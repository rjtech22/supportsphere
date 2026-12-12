import assert from "node:assert/strict";
import { randomUUID, webcrypto } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { runInNewContext } from "node:vm";
import ts from "typescript";
import { openRelayTestDatabase, root, setRelayEnabled } from "./check-ga4-relay.mjs";

const packageEntry = process.argv[2];
if (!packageEntry) throw new Error("Pass the path to a disposable @electric-sql/pglite entry point.");
const db = await openRelayTestDatabase(pathToFileURL(resolve(packageEntry)).href);
await db.exec(readFileSync(resolve(root, "supabase/staging/ga4_capture.sql"), "utf8"));

const origin = "https://ga4-privacy-fixture.vercel.app";
const project = "abcdefghijklmnopqrst";
const testKey = "synthetic-qa-header-in-memory-only-000000";
const goodEnv = {
  VERCEL: "1", VERCEL_ENV: "preview", VERCEL_GIT_COMMIT_REF: "staging/ga4-privacy-relay",
  NEXT_PUBLIC_SUPABASE_URL: `https://${project}.supabase.co`, GA4_STAGING_PROJECT_REF: project,
  GA4_PRODUCTION_PROJECT_REF: "zyxwvutsrqponmlkjihg", GA4_STAGING_PREVIEW_ORIGIN: origin,
  GA4_STAGING_TEST_KEY: testKey, GA4_RATE_LIMIT_KEY: "synthetic-rate-bucket-in-memory",
  GA4_STAGING_CAPTURE_ENABLED: "true", GA4_RELAY_ENABLED: "true",
  NEXT_PUBLIC_GA_MANUAL_PAGE_VIEWS: "true", GA4_STAGING_FIXTURES: "true"
};
const env = { ...goodEnv };
let unavailable = false;
let deniedResponses = 0;
let forbiddenNetwork = 0;
const checkpoints = [];
const rpcCalls = [];
const rpcParameters = {
  analytics_allow_ingress: ["p_scope", "p_issue"],
  analytics_issue_grant: ["p_hash", "p_landing", "p_source", "p_medium"],
  analytics_revoke_grant: ["p_hash"],
  analytics_authorize_event: ["p_hash", "p_event_id"],
  analytics_staging_issue: ["p_run", "p_case", "p_hash", "p_landing", "p_source", "p_medium"],
  analytics_staging_revoke: ["p_run", "p_case", "p_hash"],
  analytics_staging_checkpoint: ["p_run", "p_case", "p_phase", "p_hash"],
  analytics_staging_capture: ["p_run", "p_case", "p_hash", "p_event", "p_name", "p_path", "p_referrer", "p_count"]
};

function createServiceClient() {
  return {
    rpc(method, args) {
      return {
        async abortSignal(signal) {
          if (unavailable || signal.aborted) return { data: null, error: true };
          const params = rpcParameters[method].map(key => args[key]);
          const placeholders = params.map((_, i) => "$" + (i + 1)).join(",");
          const result = await db.query(`select public.${method}(${placeholders}) value`, params);
          rpcCalls.push(method);
          return { data: result.rows[0].value, error: false };
        }
      };
    }
  };
}

const require = createRequire(import.meta.url);
const cache = new Map();
function evaluate(file, globals = {}, modules = cache) {
  if (modules.has(file)) return modules.get(file);
  const exports = {};
  modules.set(file, exports);
  const src = ts.transpileModule(readFileSync(file, "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 }
  }).outputText;
  runInNewContext(src, {
    exports, process: { env }, Buffer, URL, URLSearchParams, TextDecoder, AbortSignal, AbortController, Response,
    setTimeout, clearTimeout, console: { info(_message, evidence) { checkpoints.push(evidence); } }, fetch() { forbiddenNetwork++; throw new Error("External traffic forbidden"); },
    ...globals,
    require(name) {
      if (name === "@/lib/supabase/service") return { createServiceClient };
      if (name.startsWith("@/") || name.startsWith(".")) {
        const parent = name.startsWith("@/") ? resolve(root, name.slice(2)) : resolve(dirname(file), name);
        return evaluate(existsSync(parent) ? parent : parent + ".ts", globals, modules);
      }
      return require(name);
    }
  }, { filename: file });
  return exports;
}

const relay = evaluate(resolve(root, "app/api/analytics/route.ts")).POST;
const consent = evaluate(resolve(root, "app/api/analytics/consent/route.ts")).POST;
let runId, fixture;
const record = async (caseName, expired = false) => {
  runId = randomUUID();
  fixture = caseName;
  if (expired) {
    await db.query("insert into analytics_staging_runs(id, fixture, created_at, expires_at) values ($1, $2, now() - interval '2 minutes', now() - interval '1 minute')", [runId, fixture]);
  } else {
    await db.query("insert into analytics_staging_runs(id, fixture) values ($1, $2)", [runId, fixture]);
  }
  return runId;
};
function req(body, options = {}) {
  const { token, signal, overrides = {} } = options;
  const headers = new Headers({
    "Content-Type": "application/json", origin, host: new URL(origin).host, "sec-fetch-site": "same-origin",
    "x-rnx-staging-key": testKey, "x-rnx-staging-run": runId, "x-rnx-staging-case": fixture, ...overrides
  });
  if (token) headers.set("x-analytics-grant", token);
  return new Request(origin + "/api/analytics", { method: "POST", headers, signal,
    body: typeof body === "string" ? body : JSON.stringify(body) });
}
function page(fields = {}, name = "page_view") {
  return { id: randomUUID(), name, fields: { page_location: origin + "/en", ...fields } };
}
async function check(request, status) {
  const response = await request;
  assert.equal(response.status, status);
  if (status >= 400) deniedResponses++;
  return response;
}
function grantBody(source = "direct", campaign) {
  return { action: "grant", landing: origin + "/en?qa=search-canary#private-fragment", source, campaign };
}
async function issue(source, campaign) {
  const response = await check(consent(req(grantBody(source, campaign))), 200);
  return (await response.json()).grant;
}
async function release(id) {
  await db.query("update analytics_staging_runs set released = true where id = $1", [id]);
}
async function arrivals(id) {
  for (let i = 0; i < 60; i++) {
    const result = await db.query("select arrived_at is not null as arrived from analytics_staging_runs where id = $1", [id]);
    if (result.rows[0]?.arrived) return;
    await new Promise(done => setTimeout(done, 25));
  }
  assert.fail("Protected checkpoint did not report arrival");
}

try {
  assert.equal((await db.query("select enabled from analytics_relay_control where id")).rows[0].enabled, false);
  assert.equal((await db.query("select has_table_privilege('service_role', 'analytics_staging_receipts', 'INSERT') ok")).rows[0].ok, false);
  assert.equal((await db.query("select has_function_privilege('anon', 'analytics_staging_checkpoint(uuid,text,text,text)', 'EXECUTE') ok")).rows[0].ok, false);
  assert.equal((await db.query("select has_function_privilege('service_role', 'analytics_revoke_grant(text)', 'EXECUTE') ok")).rows[0].ok, false);
  assert.equal((await db.query("select has_function_privilege('authenticated', 'analytics_staging_revoke(uuid,text,text)', 'EXECUTE') ok")).rows[0].ok, false);

  const initial = await record("direct");
  const cannotUse = [
    ["VERCEL_ENV", undefined], ["VERCEL_ENV", "production"], ["VERCEL_ENV", "development"],
    ["VERCEL_GIT_COMMIT_REF", "main"], ["VERCEL_GIT_COMMIT_REF", undefined],
    ["GA4_PRODUCTION_PROJECT_REF", project], ["GA4_STAGING_PREVIEW_ORIGIN", "https://different-fixture.vercel.app"],
    ["GA4_STAGING_PROJECT_REF", undefined], ["GA4_STAGING_PROJECT_REF", "zyxwvutsrqponmlkjihg"],
    ["NEXT_PUBLIC_SUPABASE_URL", "https://zyxwvutsrqponmlkjihg.supabase.co"],
    ["GA4_STAGING_CAPTURE_ENABLED", "false"], ["GA4_RELAY_ENABLED", "false"], ["NEXT_PUBLIC_GA_MANUAL_PAGE_VIEWS", "false"]
  ];
  for (const [name, value] of cannotUse) {
    const prior = rpcCalls.length;
    env[name] = value;
    await check(relay(req(page())), 404);
    await check(consent(req(grantBody())), 404);
    assert.equal(rpcCalls.length, prior);
    env[name] = goodEnv[name];
  }
  for (const overrides of [
    { "x-rnx-staging-key": "" }, { "x-rnx-staging-key": "x".repeat(testKey.length) },
    { "x-rnx-staging-run": "bad-id" }, { "x-rnx-staging-case": "invented" },
    { "sec-fetch-site": "cross-site" }, { origin: "https://outside.example.invalid" }
  ]) await check(consent(req(grantBody(), { overrides })), 404);
  await check(consent(req(grantBody())), 429);
  await setRelayEnabled(db, true);
  await record("direct", true);
  await check(consent(req(grantBody())), 404);
  runId = initial;
  const token = await issue();

  const sanitized = page({
    page_location: origin + "/en?unknown=search-canary#private-fragment",
    page_referrer: origin + "/en/about?q=email-canary#private-fragment"
  });
  await check(relay(req(sanitized, { token })), 204);
  await check(relay(req(sanitized, { token })), 409);
  for (const payload of [
    page({}, "scroll"), page({}, "company_view"), page({}, "user_engagement"),
    page({ page_location: origin + "/en/us/companies/amazon" }),
    page({ page_referrer: "https://outside.example.invalid/en" }),
    page({ page_location: origin + "/en/search", result_count: 92 }, "search_results"),
    page({ search_term: "private" }), { events: [sanitized] }
  ]) await check(relay(req(payload, { token })), 400);
  await check(relay(req("x".repeat(4097), { token })), 413);
  const rows = (await db.query("select location_path, referrer_path from analytics_staging_receipts")).rows;
  assert.deepEqual(rows, [{ location_path: "/en", referrer_path: "/en/about" }]);
  await check(consent(req(grantBody("google"))), 400);

  for (const [caseName, source, campaign] of [
    ["referral", "referral"], ["search-referral", "google"], ["campaign", "unknown", "rnx-qa-email"]
  ]) {
    await record(caseName);
    await check(relay(req(page(), { token })), 503);
    await check(consent(req({ action: "revoke" }, { token })), 404);
    const fresh = await issue(source, campaign);
    await check(relay(req(page({ page_location: origin + "/en/search", result_count: 0 }, "search_results"), { token: fresh })), 204);
  }

  const sameRun = await record("direct");
  const withdrawalGrant = await issue();
  await check(consent(req({ action: "revoke" }, { token: withdrawalGrant, overrides: { "x-rnx-staging-key": "" } })), 404);
  await check(consent(req({ action: "revoke" }, { token: withdrawalGrant, overrides: { "x-rnx-staging-key": "x".repeat(testKey.length) } })), 404);
  await check(consent(req({ action: "revoke" }, { token: withdrawalGrant, overrides: { "x-rnx-staging-case": "referral" } })), 404);
  await check(consent(req({ action: "revoke" }, { token: "a".repeat(64) })), 404);
  env.GA4_STAGING_CAPTURE_ENABLED = "false";
  await check(relay(req(page(), { token: withdrawalGrant })), 404);
  unavailable = true;
  await check(consent(req({ action: "revoke" }, { token: withdrawalGrant })), 503);
  unavailable = false;
  await check(consent(req({ action: "revoke" }, { token: withdrawalGrant })), 204);
  await check(consent(req({ action: "revoke" }, { token: withdrawalGrant })), 204);
  env.GA4_STAGING_CAPTURE_ENABLED = "true";
  await check(relay(req(page(), { token: withdrawalGrant })), 410);

  const expiring = await record("direct");
  const expiredGrant = await issue();
  await db.query("update analytics_staging_runs set created_at = now() - interval '2 minutes', expires_at = now() - interval '1 minute' where id = $1", [expiring]);
  await check(relay(req(page(), { token: expiredGrant })), 503);
  await check(consent(req({ action: "revoke" }, { token: expiredGrant })), 204);
  assert.notEqual(sameRun, expiring);

  const activeRun = await record("direct");
  const timedOutGrant = await issue();
  await db.query("update analytics_grants set expires_at = now() - interval '1 second' where grant_hash in (select grant_hash from analytics_staging_grants where run_id = $1)", [activeRun]);
  await check(relay(req(page(), { token: timedOutGrant })), 410);
  await check(consent(req({ action: "revoke" }, { token: timedOutGrant })), 204);

  const front = await record("cancel-before-authorization");
  const frontGrant = await issue();
  const beforeRevoke = relay(req(page(), { token: frontGrant }));
  await arrivals(front);
  await check(consent(req({ action: "revoke" }, { token: frontGrant })), 204);
  await release(front);
  await check(beforeRevoke, 410);

  const back = await record("cancel-before-capture");
  const backGrant = await issue();
  const afterAuth = relay(req(page(), { token: backGrant }));
  await arrivals(back);
  await check(consent(req({ action: "revoke" }, { token: backGrant })), 204);
  await release(back);
  await check(afterAuth, 503);

  const abortRun = await record("cancel-before-capture");
  const cancelledGrant = await issue();
  const controller = new AbortController();
  const interrupted = relay(req(page(), { token: cancelledGrant, signal: controller.signal }));
  await arrivals(abortRun);
  const revokeDuringAbort = consent(req({ action: "revoke" }, { token: cancelledGrant }));
  controller.abort();
  await release(abortRun);
  await check(interrupted, 503);
  await check(revokeDuringAbort, 204);
  assert.ok(checkpoints.some(entry => entry.runId === abortRun && entry.reason === "client_aborted"));

  await db.exec("delete from analytics_ingress");
  const timeoutRun = await record("cancel-before-capture");
  const timeoutGrant = await issue();
  const timeoutRequest = relay(req(page(), { token: timeoutGrant }));
  await arrivals(timeoutRun);
  await check(timeoutRequest, 503);
  assert.ok(checkpoints.some(entry => entry.runId === timeoutRun && entry.reason === "checkpoint_timeout"));

  const disableRun = await record("cancel-before-capture");
  const disabledGrant = await issue();
  const flight = relay(req(page(), { token: disabledGrant }));
  await arrivals(disableRun);
  await setRelayEnabled(db, false);
  await release(disableRun);
  await check(flight, 503);
  await check(relay(req(page(), { token: disabledGrant })), 429);
  unavailable = true;
  await check(relay(req(page(), { token: disabledGrant })), 503);
  unavailable = false;
  await setRelayEnabled(db, true);
  await check(relay(req(page(), { token: disabledGrant })), 410);

  // Protect the sink independently of the HTTP gate and of an accepted relay grant.
  const directSql = await db.query(
    "select analytics_staging_capture($1,$2,$3,$4,$5,$6,$7,$8) ok",
    [disableRun, fixture, "a".repeat(64), randomUUID(), "page_view", "/en", null, null]
  );
  assert.equal(directSql.rows[0].ok, false);
  const captured = (await db.query("select event_name, location_path, referrer_path, acquisition_medium from analytics_staging_receipts order by captured_at")).rows;
  assert.equal(captured.length, 4);
  assert.deepEqual(captured.map(row => row.acquisition_medium), ["none", "referral", "search_referral", "email"]);
  // Use a fresh fixture for bounds. Advance the synthetic bucket without waiting in real time.
  await db.exec("delete from analytics_ingress");
  const boundedRun = await record("direct");
  const bounded = await issue();
  await issue();
  await issue();
  const beforeDeniedIssue = (await db.query("select count(*)::int as count from analytics_grants")).rows[0].count;
  await check(consent(req(grantBody())), 404);
  assert.equal((await db.query("select count(*)::int as count from analytics_grants")).rows[0].count, beforeDeniedIssue);
  for (let i = 0; i < 20; i++) {
    await db.exec("update analytics_grants set credits = 10");
    await check(relay(req(page(), { token: bounded })), 204);
  }
  await check(relay(req(page(), { token: bounded })), 503);
  const boundedCount = (await db.query("select count(*)::int as count from analytics_staging_receipts where run_id = $1", [boundedRun])).rows[0].count;
  assert.equal(boundedCount, 20);

  await db.exec("delete from analytics_ingress");
  const crossTabRun = await record("direct");
  const shared = new Map();
  const allRequests = [];
  const storage = {
    get length() { return shared.size; },
    key: i => [...shared.keys()][i] ?? null,
    getItem: key => shared.get(key) ?? null,
    setItem: (key, value) => shared.set(key, value),
    removeItem: key => shared.delete(key)
  };
  function tab(path) {
    const location = new URL(path, origin);
    const client = evaluate(resolve(root, "lib/analytics.ts"), {
      location, document: { referrer: "" }, localStorage: storage, window: { location, dispatchEvent() {} },
      navigator: {}, Event, crypto: webcrypto,
      fetch(path, options) {
        // Fixture authentication is attached at the transport boundary, outside the client module.
        const supplied = options.headers ?? {};
        assert.ok(!Object.hasOwn(supplied, "x-rnx-staging-key"));
        const call = req(options.body, { token: supplied["X-Analytics-Grant"], signal: options.signal });
        const response = path.endsWith("/consent") ? consent(call) : relay(call);
        allRequests.push(response);
        return response;
      }
    }, new Map());
    return {
      client,
      navigate(path) {
        location.href = new URL(path, origin).href;
        client.observeAnalyticsNavigation();
      }
    };
  }
  async function waitFor(predicate) {
    for (let attempt = 0; attempt < 100; attempt++) {
      if (await predicate()) return;
      await new Promise(resolve => setTimeout(resolve, 20));
    }
    assert.fail("Local client fixture did not finish");
  }
  const a = tab("/en"), b = tab("/en/contact");
  a.navigate("/en");
  b.navigate("/en/contact");
  assert.equal(allRequests.length, 0);
  a.client.saveConsent("granted");
  const count = async () => (await db.query(
    "select count(*)::int as total from analytics_staging_receipts where run_id = $1", [crossTabRun])).rows[0].total;
  await waitFor(async () => await count() === 1);
  b.client.synchronizeAnalyticsConsent();
  await waitFor(async () => await count() === 2);
  b.client.saveConsent("denied");
  a.client.synchronizeAnalyticsConsent();
  await waitFor(() => !b.client.revocationPending());
  const beforeDeniedNavigation = allRequests.length;
  a.navigate("/en/guides");
  b.navigate("/en/privacy-policy");
  assert.equal(allRequests.length, beforeDeniedNavigation);
  assert.equal(await count(), 2);

  assert.equal(forbiddenNetwork, 0);
  console.log(JSON.stringify({ intercepted: captured, boundedRunReceipts: boundedCount, twoTabFixtureReceipts: await count(), negativeResponses: deniedResponses,
    externalFetchAttempts: forbiddenNetwork, unauthorizedCaptures: 0,
    checkpointOutcomes: checkpoints.map(entry => ({ phase: entry.phase, reason: entry.reason })),
    races: ["revoke before authorization", "revoke before capture", "abort before capture", "disable in same instance", "registry outage", "stale grant after enable"] }, null, 2));
} finally {
  await db.close();
}
