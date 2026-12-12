import { acquisitionHint, analyticsCampaignFixture, analyticsGrantPattern, analyticsUrl,
  type AnalyticsEventName, type AnalyticsFields } from "./analytics-payload";

export type AnalyticsEvent = Exclude<AnalyticsEventName, "page_view">;
export const consentKey = "resolvenexa-consent-v1";
export const analyticsConsentStatus = "resolvenexa:analytics-consent-status";
const grantKey = consentKey + ":grant";
const pendingPrefix = consentKey + ":revoke:";

const enabled = process.env.NEXT_PUBLIC_GA_MANUAL_PAGE_VIEWS === "true";
type Choice = "granted" | "denied";
type Consent = { choice: Choice; revision: string };
type StoredGrant = { token: string; revision: string };
type Page = { key: string; location: string; referrer: string; grant?: string };

let page: Page | undefined;
let previousLocation = "";
let lastSearch = "";
let suspended = false;
let storageFailed = false;
let issuing = false;
let revoking = false;
const requests = new Map<AbortController, string>();

export function analyticsStorageKey(key: string | null) {
  return key === null || key === consentKey || key === grantKey || key.startsWith(pendingPrefix);
}

function stored(): Consent | null {
  try {
    const raw = localStorage.getItem(consentKey);
    if (raw === "denied") return { choice: "denied", revision: "" };
    const value = JSON.parse(raw ?? "null");
    return value && ["granted", "denied"].includes(value.choice) && typeof value.revision === "string" ? value : null;
  } catch {
    return null;
  }
}

function storedGrant(): StoredGrant | null {
  try {
    const value = JSON.parse(localStorage.getItem(grantKey) ?? "null");
    return value && typeof value.token === "string" && analyticsGrantPattern.test(value.token) &&
      typeof value.revision === "string" ? value : null;
  } catch {
    return null;
  }
}

function pendingTokens() {
  try {
    const tokens: string[] = [];
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (!key?.startsWith(pendingPrefix)) continue;
      const token = key.slice(pendingPrefix.length);
      if (analyticsGrantPattern.test(token)) tokens.push(token);
    }
    return tokens;
  } catch {
    return [];
  }
}

function write(key: string, value: string) {
  try {
    localStorage.setItem(key, value);
    return true;
  } catch {
    storageFailed = true;
    return false;
  }
}

function notifyConsent() {
  window.dispatchEvent(new Event(analyticsConsentStatus));
}

export function readConsent() {
  return storageFailed ? "denied" : stored()?.choice ?? null;
}

export function revocationPending() {
  return pendingTokens().length > 0;
}

function activeGrant() {
  const consent = stored();
  const grant = storedGrant();
  return enabled && !suspended && !storageFailed && consent?.choice === "granted" &&
    !revocationPending() && grant?.revision === consent.revision ? grant.token : undefined;
}

async function consentRequest(body: object, grant?: string) {
  return fetch("/api/analytics/consent", {
    method: "POST", credentials: "same-origin", referrerPolicy: "no-referrer",
    headers: { "Content-Type": "application/json", ...(grant ? { "X-Analytics-Grant": grant } : {}) },
    body: JSON.stringify(body), signal: AbortSignal.timeout(4500)
  });
}

async function revokePending() {
  if (revoking || !revocationPending()) return;
  revoking = true;
  let complete = false;
  try {
    for (const grant of pendingTokens()) {
      const response = await consentRequest({ action: "revoke" }, grant);
      if (!response.ok) return;
      localStorage.removeItem(pendingPrefix + grant);
      if (storedGrant()?.token === grant) localStorage.removeItem(grantKey);
    }
    complete = true;
  } catch {
    // Retain unacknowledged revocations for the next online retry.
  } finally {
    revoking = false;
    notifyConsent();
  }
  if (complete) synchronizeAnalyticsConsent();
}

export function saveConsent(choice: Choice) {
  const previous = stored();
  const previousGrant = storedGrant();
  const revision = choice === "granted" && previous?.choice === "granted" ? previous.revision : crypto.randomUUID();
  storageFailed = false;
  const written = write(consentKey, JSON.stringify({ choice, revision }));
  if (choice === "denied" && previousGrant) {
    if (!write(pendingPrefix + previousGrant.token, "1") || !written) {
      void consentRequest({ action: "revoke" }, previousGrant.token).catch(() => {});
    }
  }
  synchronizeAnalyticsConsent();
  notifyConsent();
}

function routeKey() {
  return window.location.pathname + window.location.search;
}

function navigationReferrer() {
  const sameOrigin = analyticsUrl(document.referrer, location.origin);
  return previousLocation || (sameOrigin && URL.parse(sameOrigin)?.origin === location.origin ? sameOrigin : "");
}

async function acquireGrant() {
  if (issuing || suspended || storageFailed || !enabled || !page?.location) return;
  const initial = stored();
  if (initial?.choice !== "granted" || activeGrant() || revocationPending()) return;
  const revision = initial.revision;
  issuing = true;
  async function issue() {
    const current = stored();
    const atRequest = page;
    if (current?.choice !== "granted" || activeGrant() || revocationPending() ||
        current.revision !== revision || !atRequest?.location || suspended || storageFailed) return;
    const q = new URLSearchParams(location.search);
    const campaign = q.get("rnx_campaign") === analyticsCampaignFixture ? analyticsCampaignFixture : undefined;
    const source = q.has("gclid") || q.has("utm_source") ? "unknown" : acquisitionHint(document.referrer, location.origin);
    const response = await consentRequest({ action: "grant", landing: atRequest.location, source, campaign });
    if (!response.ok) return;
    const { grant } = await response.json();
    if (typeof grant !== "string" || !analyticsGrantPattern.test(grant)) return;
    const latest = stored();
    if (latest?.choice === "granted" && latest.revision === current.revision && page?.key === atRequest.key && !activeGrant() &&
        !revocationPending() && !storageFailed && write(grantKey, JSON.stringify({ token: grant, revision: latest.revision }))) {
      notifyConsent();
      return;
    }

    if (write(pendingPrefix + grant, "1")) {
      void revokePending();
    } else {
      await consentRequest({ action: "revoke" }, grant).catch(() => {});
    }
  }
  try {
    if (navigator.locks) await navigator.locks.request("resolvenexa-analytics-grant", issue);
    else await issue();
  } catch {
    // Only a later route or explicit consent action may retry a failed grant.
  } finally {
    issuing = false;
    measurePage();
  }
}

function send(name: AnalyticsEventName, fields: AnalyticsFields) {
  const token = activeGrant();
  if (!token) return false;

  const abort = new AbortController();
  requests.set(abort, token);
  void fetch("/api/analytics", {
    method: "POST", credentials: "same-origin", referrerPolicy: "no-referrer",
    headers: { "Content-Type": "application/json", "X-Analytics-Grant": token },
    body: JSON.stringify({ id: crypto.randomUUID(), name, fields }), signal: abort.signal
  }).then(response => {
    if (response.status !== 410) return;
    if (storedGrant()?.token !== token) return;
    localStorage.removeItem(grantKey);
    // A later navigation may acquire a fresh grant. The expired event stays dropped.
  }).catch(() => {}).finally(() => requests.delete(abort));
  return true;
}

function measurePage() {
  const grant = activeGrant();
  if (!grant || !page || page.grant === grant || page.key !== routeKey() || !page.location) return;
  if (!send("page_view", { page_location: page.location, page_referrer: page.referrer })) return;
  page.grant = grant;
  previousLocation = page.location;
}

export function synchronizeAnalyticsConsent() {
  const grant = activeGrant();
  for (const [request, startedUnder] of requests) {
    if (grant === startedUnder) continue;
    request.abort();
    requests.delete(request);
  }
  if (stored()?.choice !== "granted") {
    previousLocation = "";
    if (page) page.referrer = "";
  }
  if (revocationPending()) void revokePending();
  else if (!grant) void acquireGrant();
  measurePage();
}

export function observeAnalyticsNavigation(restore = false) {
  const key = routeKey();
  if (restore || page?.key !== key) {
    page = { key, location: analyticsUrl(key, location.origin), referrer: navigationReferrer() };
    if (lastSearch && !lastSearch.startsWith(key + "\n")) lastSearch = "";
  }
  synchronizeAnalyticsConsent();
}

export function suspendAnalytics() {
  suspended = true;
  synchronizeAnalyticsConsent();
}

export function restoreAnalytics() {
  suspended = false;
  observeAnalyticsNavigation(true);
}

export function trackEvent(name: AnalyticsEvent, fields: AnalyticsFields = {}) {
  if (typeof window === "undefined" || !activeGrant()) return false;
  const key = routeKey();
  const current = analyticsUrl(key, location.origin);
  if (!current) return false;
  return send(name, {
    ...fields, page_location: current, page_referrer: page?.key === key ? page.referrer : navigationReferrer()
  });
}

export function trackSearchResults(resultCount: number) {
  const key = routeKey() + "\n" + activeGrant();
  if (lastSearch === key || !trackEvent("search_results", { result_count: resultCount })) return;
  lastSearch = key;
  if (resultCount === 0) trackEvent("no_result_search");
}
