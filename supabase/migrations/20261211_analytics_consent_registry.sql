-- Apply only to an isolated database during local validation.
create table public.analytics_relay_control (
  id boolean primary key default true check (id),
  enabled boolean not null default false,
  generation bigint not null default 0
);
insert into public.analytics_relay_control (id) values (true);

create function public.analytics_control_generation() returns trigger
language plpgsql set search_path = ''
as $$
begin
  new.generation := old.generation + case when new.enabled <> old.enabled then 1 else 0 end;
  return new;
end;
$$;
create trigger analytics_control_epoch before update on public.analytics_relay_control
  for each row execute function public.analytics_control_generation();

create table public.analytics_grants (
  grant_hash text primary key,
  generation bigint not null,
  issued_at timestamptz not null,
  expires_at timestamptz not null,
  revoked boolean not null default false,
  landing_path text not null,
  acquisition_source text not null,
  acquisition_medium text not null,
  credits numeric not null default 10,
  replenished_at timestamptz not null
);
create index analytics_grants_expiry on public.analytics_grants (expires_at);

create table public.analytics_event_claims (
  event_id uuid primary key,
  grant_hash text not null,
  claimed_at timestamptz not null
);
create index analytics_event_claims_grant_time on public.analytics_event_claims (grant_hash, claimed_at);
create index analytics_event_claims_expiry on public.analytics_event_claims (claimed_at);

create table public.analytics_ingress (
  scope text not null,
  minute timestamptz not null,
  hits integer not null,
  primary key (scope, minute)
);
create index analytics_ingress_expiry on public.analytics_ingress (minute);

alter table public.analytics_relay_control enable row level security;
alter table public.analytics_grants enable row level security;
alter table public.analytics_event_claims enable row level security;
alter table public.analytics_ingress enable row level security;
revoke all on public.analytics_relay_control, public.analytics_grants, public.analytics_event_claims, public.analytics_ingress
  from public, anon, authenticated, service_role;

-- The runtime row is always locked first, then the grant row if applicable.
-- The owner can disable forwarding by updating the single control row.
create function public.analytics_allow_ingress(p_scope text, p_issue boolean)
returns boolean
language plpgsql security definer set search_path = ''
as $$
declare
  v_enabled boolean;
  v_hits integer;
  v_limit integer := case when p_issue then 12 else 120 end;
begin
  select enabled into v_enabled from public.analytics_relay_control where id for share;
  if v_enabled is distinct from true then return false; end if;
  insert into public.analytics_ingress as rate (scope, minute, hits)
    values ((case when p_issue then 'issue:' else 'collect:' end) || p_scope, date_trunc('minute', clock_timestamp()), 1)
    on conflict (scope, minute) do update set hits = rate.hits + 1 where rate.hits < v_limit
    returning hits into v_hits;
  return v_hits is not null;
end;
$$;

create function public.analytics_issue_grant(p_hash text, p_landing text, p_source text, p_medium text)
returns boolean
language plpgsql security definer set search_path = ''
as $$
declare
  v_enabled boolean;
  v_generation bigint;
  v_now timestamptz := clock_timestamp();
begin
  select enabled, generation into v_enabled, v_generation from public.analytics_relay_control where id for share;
  if v_enabled is distinct from true then return false; end if;

  -- Opportunistic, bounded retention cleanup. Skip rows other functions hold.
  delete from public.analytics_event_claims where event_id in (
    select event_id from public.analytics_event_claims where claimed_at < v_now - interval '25 hours'
    order by claimed_at limit 250 for update skip locked
  );
  delete from public.analytics_grants where grant_hash in (
    select grant_hash from public.analytics_grants where expires_at < v_now
    order by expires_at limit 100 for update skip locked
  );
  delete from public.analytics_ingress where (scope, minute) in (
    select scope, minute from public.analytics_ingress where minute < v_now - interval '1 hour'
    order by minute limit 250 for update skip locked
  );
  insert into public.analytics_grants (grant_hash, generation, issued_at, expires_at, landing_path, acquisition_source, acquisition_medium, replenished_at)
    values (p_hash, v_generation, v_now, v_now + interval '30 minutes', p_landing, p_source, p_medium, v_now);
  return true;
end;
$$;

create function public.analytics_revoke_grant(p_hash text)
returns boolean
language plpgsql security definer set search_path = ''
as $$
begin
  -- Remain available even if the operator has disabled collection.
  perform 1 from public.analytics_relay_control where id for share;
  update public.analytics_grants set revoked = true where grant_hash = p_hash;
  return true;
end;
$$;

create function public.analytics_authorize_event(p_hash text, p_event_id uuid)
returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  v_enabled boolean;
  v_generation bigint;
  v_grant public.analytics_grants%rowtype;
  v_now timestamptz;
  v_credits numeric;
  v_inserted uuid;
begin
  select enabled, generation into v_enabled, v_generation from public.analytics_relay_control where id for share;
  if v_enabled is distinct from true then return jsonb_build_object('status', 'disabled'); end if;

  select * into v_grant from public.analytics_grants where grant_hash = p_hash for update;
  v_now := clock_timestamp();
  if v_grant.grant_hash is null or v_grant.generation <> v_generation or v_grant.revoked or v_grant.expires_at <= v_now then
    return jsonb_build_object('status', 'expired');
  end if;

  v_credits := least(10, v_grant.credits + greatest(0, extract(epoch from v_now - v_grant.replenished_at)));
  if v_credits < 1 or (select count(*) from public.analytics_event_claims
      where grant_hash = p_hash and claimed_at > v_now - interval '1 minute') >= 60 then
    return jsonb_build_object('status', 'limited');
  end if;

  insert into public.analytics_event_claims (event_id, grant_hash, claimed_at)
    values (p_event_id, p_hash, v_now) on conflict (event_id) do nothing returning event_id into v_inserted;
  if v_inserted is null then return jsonb_build_object('status', 'replay'); end if;

  update public.analytics_grants set credits = v_credits - 1, replenished_at = v_now,
    expires_at = least(issued_at + interval '24 hours', v_now + interval '30 minutes') where grant_hash = p_hash;
  return jsonb_build_object('status', 'authorized', 'session_id', floor(extract(epoch from v_grant.issued_at)),
    'landing_path', v_grant.landing_path, 'source', v_grant.acquisition_source, 'medium', v_grant.acquisition_medium);
end;
$$;

revoke all on function public.analytics_allow_ingress(text, boolean), public.analytics_issue_grant(text, text, text, text),
  public.analytics_revoke_grant(text), public.analytics_authorize_event(text, uuid) from public, anon, authenticated;
grant execute on function public.analytics_allow_ingress(text, boolean), public.analytics_issue_grant(text, text, text, text),
  public.analytics_revoke_grant(text), public.analytics_authorize_event(text, uuid) to service_role;
