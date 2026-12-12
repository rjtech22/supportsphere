export const analyticsEvents = [
  "page_view", "search", "search_results", "no_result_search", "organic_landing_view",
  "guide_view", "category_view", "country_select", "generator_use", "generator_copy",
  "company_view", "official_support_click", "affiliate_click", "sponsored_listing_click",
  "report_incorrect_info"
] as const;

export const analyticsGrantPattern = /^[a-f0-9]{64}$/;
export const analyticsCampaignFixture = "rnx-qa-email";
export const searchSources = ["google", "bing", "duckduckgo", "yahoo", "ecosia", "yandex"] as const;
export type AnalyticsEventName = (typeof analyticsEvents)[number];
export type AnalyticsFields = Record<string, string | number | boolean>;

export function analyticsUrl(raw: string, origin: string, originOnly = false) {
  if (!raw) return "";
  const url = URL.parse(raw, origin);
  if (!url || !["https:", "http:"].includes(url.protocol)) return "";
  if (originOnly) return url.origin;
  if (!/^\/(?:[a-z0-9-]{1,80}(?:\/[a-z0-9-]{1,80}){0,4}\/?)?$/i.test(url.pathname)) return "";
  return url.origin + url.pathname;
}

export function acquisitionHint(referrer: string, origin: string) {
  if (!referrer) return "direct";
  const url = URL.parse(referrer);
  if (!url || !["http:", "https:"].includes(url.protocol)) return "unknown";
  if (url.origin === origin) return "unknown";
  const host = url.hostname.toLowerCase();
  if (/^(?:www\.)?google\.(?:com|co\.uk|ca|com\.au|co\.in|fr|de|co\.jp)$/.test(host)) return "google";
  return searchSources.slice(1).find(source =>
    host === source + ".com" || host === "www." + source + ".com" ||
    (source === "yahoo" && host === "search.yahoo.com") ||
    (source === "yandex" && host === "yandex.ru") ||
    (source === "ecosia" && host === "www.ecosia.org")
  ) ?? "referral";
}
