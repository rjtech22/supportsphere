-- Private hosted QA sink. This file is deliberately outside supabase/migrations.
-- Apply only to a separately approved staging database. There are no seeded runs.
create table public.analytics_staging_runs (
  id uuid primary key,
  fixture text not null check (fixture in (
    'direct', 'referral', 'search-referral', 'campaign', 'cancel-before-authorization', 'cancel-before-capture'
  )),
  created_at timestamptz not null default clock_timestamp(),
  expires_at timestamptz not null default (clock_timestamp() + interval '10 minutes'),
  arrived_at timestamptz,
  released boolean not null default false,
  check (expires_at > created_at and expires_at <= created_at + interval '15 minutes')
);

create table public.analytics_staging_grants (
  run_id uuid not null references public.analytics_staging_runs(id) on delete cascade,
  grant_hash text primary key
);

create table public.analytics_staging_receipts (
  event_id uuid primary key,
  run_id uuid not null references public.analytics_staging_runs(id) on delete cascade,
  captured_at timestamptz not null default clock_timestamp(),
  event_name text not null,
  location_path text not null,
  referrer_path text,
  result_count integer,
  landing_path text not null,
  acquisition_source text not null,
  acquisition_medium text not null
);
create index analytics_staging_receipts_run on public.analytics_staging_receipts (run_id);
create index analytics_staging_grants_run on public.analytics_staging_grants (run_id);

alter table public.analytics_staging_runs enable row level security;
alter table public.analytics_staging_grants enable row level security;
alter table public.analytics_staging_receipts enable row level security;
revoke all on public.analytics_staging_runs, public.analytics_staging_grants, public.analytics_staging_receipts
  from public, anon, authenticated, service_role;

create function public.analytics_staging_issue(p_run uuid, p_case text, p_hash text, p_landing text,
  p_source text, p_medium text)
returns boolean
language plpgsql security definer set search_path = ''
as $$
declare
  v_enabled boolean;
  v_run public.analytics_staging_runs%rowtype;
begin
  if p_run is null or p_case is null or p_hash is null or p_hash !~ '^[a-f0-9]{64}$'
     or p_landing is null or p_source is null or p_medium is null then return false; end if;
  select enabled into v_enabled from public.analytics_relay_control where id for share;
  if v_enabled is distinct from true then return false; end if;
  select * into v_run from public.analytics_staging_runs where id = p_run for update;
  if v_run.id is null or v_run.fixture <> p_case or v_run.expires_at <= clock_timestamp() then return false; end if;
  if p_landing not in ('/en', '/en/about', '/en/contact', '/en/privacy-policy', '/en/guides', '/en/search',
      '/en/guides/how-to-request-a-refund') or not (
    (p_case in ('direct', 'cancel-before-authorization', 'cancel-before-capture') and p_source = 'direct' and p_medium = 'none') or
    (p_case = 'referral' and p_source = 'referral' and p_medium = 'referral') or
    (p_case = 'search-referral' and p_source = 'google' and p_medium = 'search_referral') or
    (p_case = 'campaign' and p_source = 'qa_newsletter' and p_medium = 'email')
  ) then return false; end if;
  if (select count(*) from public.analytics_staging_grants where run_id = p_run) >= 3 then return false; end if;

  if not public.analytics_issue_grant(p_hash, p_landing, p_source, p_medium) then return false; end if;
  insert into public.analytics_staging_grants (run_id, grant_hash) values (p_run, p_hash);
  return true;
end;
$$;

create function public.analytics_staging_revoke(p_run uuid, p_case text, p_hash text)
returns boolean
language plpgsql security definer set search_path = ''
as $$
begin
  if p_run is null or p_case is null or p_hash is null or p_hash !~ '^[a-f0-9]{64}$' then return false; end if;
  -- Use the same lock order as capture. An expired bound grant can still be cleaned up.
  perform 1 from public.analytics_relay_control where id for share;
  perform 1 from public.analytics_grants where grant_hash = p_hash for update;
  perform 1 from public.analytics_staging_runs r
    join public.analytics_staging_grants g on g.run_id = r.id
    where r.id = p_run and r.fixture = p_case and g.grant_hash = p_hash for share of r;
  if not found then return false; end if;
  return public.analytics_revoke_grant(p_hash);
end;
$$;

create function public.analytics_staging_checkpoint(p_run uuid, p_case text, p_phase text, p_hash text)
returns text
language plpgsql security definer set search_path = ''
as $$
declare
  v_run public.analytics_staging_runs%rowtype;
begin
  if p_run is null or p_case is null or p_phase is null or p_phase not in ('before_authorization', 'before_capture') or p_hash is null then return 'reject'; end if;
  select * into v_run from public.analytics_staging_runs where id = p_run for update;
  if v_run.id is null or v_run.fixture <> p_case or v_run.expires_at <= clock_timestamp() then return 'reject'; end if;
  if not exists (
    select 1 from public.analytics_staging_grants where run_id = p_run and grant_hash = p_hash
  ) then return 'reject'; end if;

  if not v_run.released and (
    (p_case = 'cancel-before-authorization' and p_phase = 'before_authorization') or
    (p_case = 'cancel-before-capture' and p_phase = 'before_capture')
  ) then
    if v_run.arrived_at is null then
      update public.analytics_staging_runs set arrived_at = clock_timestamp() where id = p_run;
    end if;
    return 'hold';
  end if;
  return 'pass';
end;
$$;

create function public.analytics_staging_capture(p_run uuid, p_case text, p_hash text, p_event uuid, p_name text,
  p_path text, p_referrer text, p_count integer)
returns boolean
language plpgsql security definer set search_path = ''
as $$
declare
  v_enabled boolean;
  v_generation bigint;
  v_grant public.analytics_grants%rowtype;
  v_run public.analytics_staging_runs%rowtype;
  v_paths constant text[] := array['/en', '/en/about', '/en/contact', '/en/privacy-policy', '/en/guides', '/en/search',
    '/en/guides/how-to-request-a-refund'];
  v_inserted uuid;
  v_now timestamptz;
begin
  if p_run is null or p_case is null or p_hash is null or p_event is null or p_name is null or p_name not in ('page_view', 'search', 'search_results', 'no_result_search', 'guide_view')
     or p_path is null or not (p_path = any(v_paths)) or (p_referrer is not null and not (p_referrer = any(v_paths)))
     or (p_name = 'search_results' and (p_count is null or p_count not in (0, 3)))
     or (p_name <> 'search_results' and p_count is not null)
     or (p_name in ('search_results', 'no_result_search') and p_path <> '/en/search')
     or (p_name = 'guide_view' and p_path <> '/en/guides/how-to-request-a-refund') then return false; end if;

  -- Capture takes the same runtime and grant locks as authorization. A newer revoke or disable wins.
  select enabled, generation into v_enabled, v_generation from public.analytics_relay_control where id for share;
  if v_enabled is distinct from true then return false; end if;
  select * into v_grant from public.analytics_grants where grant_hash = p_hash for share;
  select * into v_run from public.analytics_staging_runs where id = p_run for update;
  v_now := clock_timestamp();
  if v_grant.grant_hash is null or v_grant.revoked or v_grant.expires_at <= v_now
     or v_grant.generation <> v_generation or not (v_grant.landing_path = any(v_paths))
     or v_run.id is null or v_run.fixture <> p_case or v_run.expires_at <= v_now then return false; end if;

  if not (
    (p_case in ('direct', 'cancel-before-authorization', 'cancel-before-capture') and
      v_grant.acquisition_source = 'direct' and v_grant.acquisition_medium = 'none') or
    (p_case = 'referral' and v_grant.acquisition_source = 'referral' and v_grant.acquisition_medium = 'referral') or
    (p_case = 'search-referral' and v_grant.acquisition_source = 'google' and v_grant.acquisition_medium = 'search_referral') or
    (p_case = 'campaign' and v_grant.acquisition_source = 'qa_newsletter' and v_grant.acquisition_medium = 'email')
  ) then return false; end if;
  if not exists (select 1 from public.analytics_staging_grants where run_id = p_run and grant_hash = p_hash)
     or not exists (select 1 from public.analytics_event_claims
        where event_id = p_event and grant_hash = p_hash and claimed_at >= v_now - interval '10 seconds')
     or (select count(*) from public.analytics_staging_receipts where run_id = p_run) >= 20 then return false; end if;

  insert into public.analytics_staging_receipts (event_id, run_id, event_name, location_path, referrer_path, result_count,
    landing_path, acquisition_source, acquisition_medium)
    values (p_event, p_run, p_name, p_path, p_referrer, p_count, v_grant.landing_path, v_grant.acquisition_source,
      v_grant.acquisition_medium)
    on conflict (event_id) do nothing returning event_id into v_inserted;
  return v_inserted is not null;
end;
$$;

revoke all on function public.analytics_staging_issue(uuid, text, text, text, text, text), public.analytics_staging_revoke(uuid, text, text),
  public.analytics_staging_checkpoint(uuid, text, text, text),
  public.analytics_staging_capture(uuid, text, text, uuid, text, text, text, integer)
  from public, anon, authenticated;
grant execute on function public.analytics_staging_issue(uuid, text, text, text, text, text), public.analytics_staging_revoke(uuid, text, text),
  public.analytics_staging_checkpoint(uuid, text, text, text),
  public.analytics_staging_capture(uuid, text, text, uuid, text, text, text, integer)
  to service_role;

-- The staging service calls only the run-scoped grant and revoke RPCs.
revoke execute on function public.analytics_issue_grant(text, text, text, text), public.analytics_revoke_grant(text) from service_role;

