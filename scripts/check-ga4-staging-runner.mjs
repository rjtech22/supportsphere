import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { createSyntheticRunner } from "./run-ga4-staging-fixture.mjs";

const origin = "https://ga4-privacy-fixture.vercel.app";
const env = {
  GA4_STAGING_PREVIEW_ORIGIN: origin, GA4_QA_BRANCH: "staging/ga4-privacy-relay",
  GA4_QA_RUN_ID: randomUUID(), GA4_STAGING_TEST_KEY: "synthetic-in-memory-test-key-only-0123456"
};
const token = "a".repeat(64);
const calls = [];
const fake = async (url, options) => {
  assert.equal(url.origin, origin);
  assert.equal(options.redirect, "error");
  assert.ok(["/api/analytics", "/api/analytics/consent"].includes(url.pathname));
  const body = JSON.parse(options.body);
  calls.push({ path: url.pathname, headers: options.headers, body });
  const expected = [404, 200, 204, 409, 204, 204, 410][calls.length - 1];
  return expected === 200 ? Response.json({ grant: token }) : new Response(null, { status: expected });
};
for (const invalid of [
  { VERCEL_ENV: "production" },
  { GA4_QA_BRANCH: "main" },
  { GA4_STAGING_PREVIEW_ORIGIN: "https://resolvenexa.site" },
  { GA4_STAGING_PREVIEW_ORIGIN: origin + "/not-origin" },
  { GA4_STAGING_TEST_KEY: "" },
  { GA4_QA_RUN_ID: "unknown" }
]) assert.throws(() => createSyntheticRunner({ ...env, ...invalid }, fake));
assert.equal(calls.length, 0);
const results = await createSyntheticRunner(env, fake)();
assert.equal(calls.length, 7);
assert.equal(calls[0].headers["x-rnx-staging-key"], undefined);
for (const call of calls.slice(1)) assert.equal(call.headers["x-rnx-staging-key"], env.GA4_STAGING_TEST_KEY);
const output = JSON.stringify(results);
assert.ok(!output.includes(token) && !output.includes(env.GA4_STAGING_TEST_KEY));
assert.equal(results.status.post_revoke, 410);
console.log("PASS: six unsafe runner configurations rejected; seven mocked requests confined to approved paths; no secrets in reported evidence.");
