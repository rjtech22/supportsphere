import { timingSafeEqual } from "node:crypto";
import { setTimeout as wait } from "node:timers/promises";
import { analyticsCampaignFixture } from "@/lib/analytics-payload";
import { grantContext, registry, requestOrigin } from "@/lib/analytics-server";

const caseSources = {
  direct: "direct",
  referral: "referral",
  "search-referral": "google",
  campaign: "unknown",
  "cancel-before-authorization": "direct",
  "cancel-before-capture": "direct"
} as const;
const testPaths = new Set([
  "/en", "/en/about", "/en/contact", "/en/privacy-policy", "/en/guides", "/en/search",
  "/en/guides/how-to-request-a-refund"
]);
const eventNames = new Set(["page_view", "search", "search_results", "no_result_search", "guide_view"]);
const correlation = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const keyPattern = /^[A-Za-z0-9_-]{32,128}$/;

export type StagingRun = { runId: string; fixture: keyof typeof caseSources; origin: string };
type Event = { id: string; name: string; params: Record<string, string | number> };
type Phase = "before_authorization" | "before_capture";

function isStagingPreviewOrigin(value: string) {
  const url = URL.parse(value);
  return url?.origin === value && url.protocol === "https:" && !url.port &&
    /^[a-z0-9-]+[.]vercel[.]app$/.test(url.hostname);
}

function stagingIdentityConfigured() {
  const project = process.env.GA4_STAGING_PROJECT_REF ?? "";
  const production = process.env.GA4_PRODUCTION_PROJECT_REF ?? "";
  const origin = process.env.GA4_STAGING_PREVIEW_ORIGIN ?? "";
  return process.env.VERCEL === "1" && process.env.VERCEL_ENV === "preview" &&
    process.env.VERCEL_GIT_COMMIT_REF === "staging/ga4-privacy-relay" &&
    /^[a-z0-9]{20}$/.test(project) && /^[a-z0-9]{20}$/.test(production) && project !== production &&
    isStagingPreviewOrigin(origin) && process.env.NEXT_PUBLIC_SUPABASE_URL === `https://${project}.supabase.co` &&
    keyPattern.test(process.env.GA4_STAGING_TEST_KEY ?? "");
}

export function stagingCaptureEnabled() {
  return stagingIdentityConfigured() &&
    process.env.NEXT_PUBLIC_GA_MANUAL_PAGE_VIEWS === "true" && process.env.GA4_RELAY_ENABLED === "true" &&
    process.env.GA4_STAGING_CAPTURE_ENABLED === "true" && Boolean(process.env.GA4_RATE_LIMIT_KEY);
}

export function stagingRun(request: Request): StagingRun | null {
  const origin = requestOrigin(request);
  if (origin !== process.env.GA4_STAGING_PREVIEW_ORIGIN || !stagingIdentityConfigured()) return null;
  const supplied = request.headers.get("x-rnx-staging-key") ?? "";
  const expected = process.env.GA4_STAGING_TEST_KEY!;
  if (!keyPattern.test(supplied) || supplied.length !== expected.length ||
    !timingSafeEqual(Buffer.from(supplied), Buffer.from(expected))) return null;
  const runId = request.headers.get("x-rnx-staging-run") ?? "";
  const fixture = request.headers.get("x-rnx-staging-case") ?? "";
  if (!correlation.test(runId) || !Object.hasOwn(caseSources, fixture)) return null;
  return { origin, runId, fixture: fixture as keyof typeof caseSources };
}

export function stagingGrantContext(input: Parameters<typeof grantContext>[0], run: StagingRun) {
  if (input.source !== caseSources[run.fixture] ||
    input.campaign !== (run.fixture === "campaign" ? analyticsCampaignFixture : undefined)) return null;
  const context = grantContext(input, run.origin);
  if (!context || !testPaths.has(context.landing)) return null;
  if (run.fixture === "campaign" && context.medium !== "email") return null;
  return context;
}

export async function stagingCheckpoint(request: Request, run: StagingRun, phase: Phase, hash: string) {
  const deadline = AbortSignal.timeout(4000);
  const signal = AbortSignal.any([request.signal, deadline]);
  while (!signal.aborted) {
    const state = await registry<string>(request, "analytics_staging_checkpoint", {
      p_run: run.runId, p_case: run.fixture, p_phase: phase, p_hash: hash
    }, signal);
    if (signal.aborted) break;
    if (state === "pass") return true;
    if (state !== "hold") return false;
    try { await wait(100, undefined, { signal }); } catch { break; }
  }
  // Only opaque synthetic correlations and the checkpoint outcome are logged.
  console.info("GA4 staging checkpoint stopped", {
    runId: run.runId, phase,
    reason: request.signal.aborted ? "client_aborted" : "checkpoint_timeout"
  });
  return false;
}

export function stagingEvent(event: Event, origin: string) {
  if (!eventNames.has(event.name)) return null;

  function path(value: string | number | undefined) {
    if (typeof value !== "string") return null;
    const url = URL.parse(value);
    return url && url.origin === origin && testPaths.has(url.pathname) ? url.pathname : null;
  }

  const location = path(event.params.page_location);
  const referrer = path(event.params.page_referrer);
  const resultCount = event.params.result_count;
  if (!location || (event.params.page_referrer && !referrer)) return null;
  if (["search_results", "no_result_search"].includes(event.name) && location !== "/en/search") return null;
  if (event.name === "guide_view" && location !== "/en/guides/how-to-request-a-refund") return null;
  if (event.name === "search_results" && resultCount !== 0 && resultCount !== 3) return null;
  return { name: event.name, location, referrer, count: typeof resultCount === "number" ? resultCount : null };
}

export function captureStagingEvent(request: Request, run: StagingRun, grantHash: string, eventId: string,
    event: NonNullable<ReturnType<typeof stagingEvent>>) {
  return registry<boolean>(request, "analytics_staging_capture", {
    p_run: run.runId, p_case: run.fixture, p_hash: grantHash, p_event: eventId, p_name: event.name,
    p_path: event.location, p_referrer: event.referrer, p_count: event.count
  });
}
