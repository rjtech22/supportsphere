import { randomUUID } from "node:crypto";
import { pathToFileURL } from "node:url";

const keyFormat = /^[A-Za-z0-9_-]{32,128}$/;
const runFormat = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

export function createSyntheticRunner(env, transport = fetch) {
  const origin = URL.parse(env.GA4_STAGING_PREVIEW_ORIGIN ?? "");
  const key = env.GA4_STAGING_TEST_KEY ?? "";
  const runId = env.GA4_QA_RUN_ID ?? "";
  const bypass = env.GA4_QA_VERCEL_BYPASS ?? "";
  const fixture = { smoke: "direct", timeout: "cancel-before-capture" }[env.GA4_QA_SCENARIO ?? "smoke"];
  if (env.VERCEL_ENV === "production" || env.GA4_QA_BRANCH !== "staging/ga4-privacy-relay" ||
      !origin || origin.origin !== env.GA4_STAGING_PREVIEW_ORIGIN || origin.protocol !== "https:" ||
      !/^[a-z0-9-]+[.]vercel[.]app$/.test(origin.hostname) || origin.port ||
      !fixture || !runFormat.test(runId) || !keyFormat.test(key) || (bypass && !keyFormat.test(bypass))) {
    throw new Error("Staging runner requires the approved Preview origin, branch, fixture, run ID, and server-side authorization.");
  }

  async function post(path, body, grant, authenticate = true) {
    return transport(new URL(path, origin), {
      method: "POST",
      redirect: "error",
      cache: "no-store",
      headers: {
        "content-type": "application/json", origin: origin.origin, "sec-fetch-site": "same-origin",
        "x-rnx-staging-run": runId, "x-rnx-staging-case": fixture,
        ...(authenticate ? { "x-rnx-staging-key": key } : {}),
        ...(grant ? { "x-analytics-grant": grant } : {}),
        ...(bypass ? { "x-vercel-protection-bypass": bypass } : {})
      },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(10000)
    });
  }

  return async function run() {
    const status = {};
    const consent = "/api/analytics/consent";
    const collect = "/api/analytics";
    const grantRequest = { action: "grant", landing: origin.origin + "/en", source: "direct" };
    function record(label, response, expected) {
      status[label] = response.status;
      if (response.status !== expected) throw new Error(`Fixture failed: ${label} returned HTTP ${response.status}, expected ${expected}.`);
    }

    record("missing_fixture_key", await post(consent, grantRequest, undefined, false), 404);
    const granted = await post(consent, grantRequest);
    record("grant", granted, 200);
    const { grant } = await granted.json();
    if (typeof grant !== "string" || !/^[a-f0-9]{64}$/.test(grant)) throw new Error("Fixture returned an invalid grant shape.");
    const event = {
      id: randomUUID(), name: "page_view",
      fields: {
        page_location: origin.origin + "/en?fixture=synthetic-marker#fixture",
        page_referrer: origin.origin + "/en/about?fixture=synthetic-marker"
      }
    };

    let revoked = false;
    try {
      if (fixture === "cancel-before-capture") {
        record("wait_for_checkpoint_timeout", await post(collect, event, grant), 503);
      } else {
        record("positive_control", await post(collect, event, grant), 204);
        record("event_replay", await post(collect, event, grant), 409);
      }
      record("revoke", await post(consent, { action: "revoke" }, grant), 204);
      revoked = true;
      record("repeat_revoke", await post(consent, { action: "revoke" }, grant), 204);
      record("post_revoke", await post(collect, { ...event, id: randomUUID() }, grant), 410);
      return { runId, fixture, status, evidence: "Correlate with protected function logs and private database receipt counts." };
    } finally {
      if (!revoked) await post(consent, { action: "revoke" }, grant).catch(() => {});
    }
  };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    const run = createSyntheticRunner(process.env);
    console.log(JSON.stringify(await run(), null, 2));
  } catch {
    // Fetch errors and response bodies may carry infrastructure details.
    console.error("Staging fixture did not complete. Inspect only approved, redacted server evidence.");
    process.exitCode = 1;
  }
}
