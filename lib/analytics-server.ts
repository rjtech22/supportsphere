import { createHash, createHmac } from "node:crypto";
import { isIP } from "node:net";
import { z } from "zod";
import { categories, companies, getCategory, getCompany, getGuide } from "@/lib/data";
import { getCountry, getGlobalCompany, globalCategories, globalCompanies } from "@/lib/global-data";
import { getDictionary, isLocale, locales } from "@/lib/i18n";
import { analyticsCampaignFixture, analyticsGrantPattern, analyticsUrl, searchSources } from "@/lib/analytics-payload";
import { createServiceClient } from "@/lib/supabase/service";

export const noContent = () => new Response(null, { status: 204 });
const maxBytes = 4096;

export function requestOrigin(request: Request) {
  const source = URL.parse(request.headers.get("origin") ?? "");
  const site = request.headers.get("sec-fetch-site");
  if (!source || (site && site !== "same-origin") ||
      !["https:", "http:"].includes(source.protocol) ||
      source.origin !== request.headers.get("origin") ||
      source.host !== request.headers.get("host")) return "";
  return source.origin;
}

export async function readAnalyticsBody(request: Request): Promise<{ value: unknown } | { status: number }> {
  const type = request.headers.get("content-type")?.split(";")[0].trim().toLowerCase();
  const encoding = request.headers.get("content-encoding")?.toLowerCase();
  if (type !== "application/json" || (encoding && encoding !== "identity")) return { status: 415 };
  const length = request.headers.get("content-length");
  if (length && !/^\d+$/.test(length)) return { status: 400 };
  if (length && Number(length) > maxBytes) return { status: 413 };
  const reader = request.body?.getReader();
  if (!reader) return { status: 400 };

  const decoder = new TextDecoder("utf-8", { fatal: true });
  let timedOut = false;
  const timer = setTimeout(() => {
    timedOut = true;
    void reader.cancel().catch(() => {});
  }, 1500);
  let size = 0;
  let raw = "";
  try {
    for (;;) {
      const chunk = await reader.read();
      if (chunk.done) break;
      size += chunk.value.byteLength;
      if (size > maxBytes) {
        void reader.cancel().catch(() => {});
        return { status: 413 };
      }
      raw += decoder.decode(chunk.value, { stream: true });
    }
    if (timedOut || request.signal.aborted) return { status: 408 };
    if (length && Number(length) !== size) return { status: 400 };
    return { value: JSON.parse(raw + decoder.decode()) };
  } catch {
    void reader.cancel().catch(() => {});
    return { status: 400 };
  } finally {
    clearTimeout(timer);
  }
}

export const validGrant = (value: string) => analyticsGrantPattern.test(value);
export const grantHash = (value: string) => createHash("sha256").update("grant:" + value).digest("hex");

export async function registry<T>(request: Request, method: string, parameters: Record<string, string | number | boolean | null>, deadline?: AbortSignal) {
  if (request.signal.aborted) return null;
  try {
    const signal = AbortSignal.any([request.signal, deadline ?? AbortSignal.timeout(1500), AbortSignal.timeout(1500)]);
    const { data, error } = await createServiceClient().rpc(method, parameters).abortSignal(signal);
    return error || signal.aborted ? null : data as T | null;
  } catch {
    return null;
  }
}

export function allowIngress(request: Request, issue: boolean) {
  const forwarded = process.env.VERCEL === "1" ? request.headers.get("x-vercel-forwarded-for")?.trim() ?? "" : "";
  const address = isIP(forwarded) ? forwarded : "shared";
  const day = new Date().toISOString().slice(0, 10);
  const scope = createHmac("sha256", process.env.GA4_RATE_LIMIT_KEY!).update(day + ":" + address).digest("hex");
  return registry<boolean>(request, "analytics_allow_ingress", { p_scope: scope, p_issue: issue });
}

const staticRoutes = new Set(["search", "guides", "about",
  "contact", "privacy-policy", "terms", "disclaimer", "tools/complaint-letter"]);
const knownCategories = new Set([...categories, ...globalCategories].map(x => x.slug));
const knownCompanies = new Set([...companies, ...globalCompanies].map(x => x.slug));
const knownGuides = new Set(locales.flatMap(locale => Object.keys(getDictionary(locale).guides.items)));

function supportedPath(path: string): boolean {
  const parts = path.split("/").filter(Boolean);
  if (!parts.length) return true;
  const locale = isLocale(parts[0]) ? parts.shift()! : "";
  if (locale && !parts.length) return true;
  if (staticRoutes.has(parts.join("/"))) return true;
  const [first, second, third] = parts;
  if (parts.length === 2 && first === "guides") return Boolean(locale ? getDictionary(locale).guides.items[second]?.title : getGuide(second));
  if (!locale) {
    return parts.length === 2 && (first === "company" && Boolean(getCompany(second)) ||
      first === "category" && Boolean(getCategory(second)));
  }
  // Country routes are derived from existing directory records.
  if (!getCountry(first)) return false;
  if (parts.length === 1) return true;

  if (parts.length !== 3) return false;
  return second === "companies" && Boolean(getGlobalCompany(first, third)) ||
    second === "categories" && knownCategories.has(third);
}

function siteUrl(value: string, origin: string) {
  const allowed = analyticsUrl(value, origin);
  const url = allowed && URL.parse(allowed);
  return url && url.origin === origin && supportedPath(url.pathname) ? url : null;
}

const optionalShort = z.string().max(500).optional();
const country = z.string().refine(x => Boolean(getCountry(x))).optional();
const locale = z.enum(locales).optional();
const generator = z.enum(["complaint", "refund", "warranty", "delivery", "bank", "followup"]);
const company = z.string().refine(x => knownCompanies.has(x));
const pathFields = { page_location: z.string().min(1).max(500), page_referrer: optionalShort };
const placements = z.enum(["inline", "top", "sidebar", "footer"]);
const fields = {
  page_view: z.strictObject(pathFields),
  search: z.strictObject({ ...pathFields, country }),
  search_results: z.strictObject({ ...pathFields, result_count: z.number().int().min(0).max(10000) }),
  no_result_search: z.strictObject(pathFields),
  organic_landing_view: z.strictObject({ ...pathFields, landing_page: z.string().max(500), search_engine: z.enum(searchSources) }),
  guide_view: z.strictObject({ ...pathFields, locale, guide: z.string().refine(x => knownGuides.has(x)) }),
  category_view: z.strictObject({ ...pathFields, locale, country, category: z.string().refine(x => knownCategories.has(x)) }),
  country_select: z.strictObject({ ...pathFields, locale, country }),
  company_view: z.strictObject({ ...pathFields, locale, country, company }),
  official_support_click: z.strictObject({ ...pathFields, locale, country, company }),
  generator_use: z.strictObject({ ...pathFields, generator_type: generator, country, locale, tone: z.enum(["professional", "polite", "firm"]) }),
  generator_copy: z.strictObject({ ...pathFields, generator_type: generator, locale }),
  report_incorrect_info: z.strictObject({ ...pathFields, page_url: z.string().max(500), issue_type: z.enum(["outdated", "wrong-link", "unsafe", "other"]) }),
  affiliate_click: z.strictObject({ ...pathFields, placement: placements.optional() }),
  sponsored_listing_click: z.strictObject({ ...pathFields, placement: placements.optional() })
};
const envelope = z.strictObject({ id: z.uuidv4(), name: z.enum(Object.keys(fields) as [keyof typeof fields]), fields: z.unknown() });
const grantInput = z.strictObject({
  action: z.literal("grant"), landing: z.string().max(500), campaign: z.literal(analyticsCampaignFixture).optional(),
  source: z.enum(["direct", "referral", "unknown", ...searchSources])
});
const revokeInput = z.strictObject({ action: z.literal("revoke") });
export const consentInput = z.discriminatedUnion("action", [grantInput, revokeInput]);

export function parseAnalyticsEvent(input: unknown, origin: string) {
  const top = envelope.safeParse(input);
  if (!top.success) return null;
  const { id, name } = top.data;
  const event = fields[name].safeParse(top.data.fields);
  if (!event.success) return null;
  const { page_location, page_referrer, ...rest } = event.data;
  const page = siteUrl(page_location, origin);
  if (!page) return null;
  const referrer = page_referrer && siteUrl(page_referrer, origin);
  const params: Record<string, string | number> = { page_location: page.href };
  if (page_referrer && !referrer) return null;
  if (referrer) params.page_referrer = referrer.href;
  for (const [key, value] of Object.entries(rest)) {
    if (key === "landing_page" || key === "page_url") {
      if (typeof value !== "string") return null;
      const related = siteUrl(value, origin);
      if (!related) return null;
      params[key] = related.pathname;
    } else if (typeof value === "string" || typeof value === "number") {
      params[key] = value;
    }
  }
  return { id, name, params };
}

export function grantContext(data: z.infer<typeof grantInput>, origin: string) {
  const landing = siteUrl(data.landing, origin);
  if (!landing) return null;
  if (data.campaign === analyticsCampaignFixture && process.env.GA4_STAGING_FIXTURES === "true" && process.env.VERCEL_ENV !== "production") {
    return { landing: landing.pathname, source: "qa_newsletter", medium: "email" };
  }
  // A search-engine referrer alone cannot distinguish organic from paid.
  const medium = data.source === "direct" ? "none" : data.source === "referral" ? "referral" :
    data.source === "unknown" ? "unknown" : "search_referral";
  return { landing: landing.pathname, source: data.source, medium };
}

export const decisionSchema = z.discriminatedUnion("status", [
  z.strictObject({ status: z.literal("authorized"), session_id: z.number().int().positive(),
    landing_path: z.string(), source: z.string(), medium: z.string() }),
  z.strictObject({ status: z.literal("expired") }),
  z.strictObject({ status: z.literal("disabled") }),
  z.strictObject({ status: z.literal("limited") }),
  z.strictObject({ status: z.literal("replay") })
]);
