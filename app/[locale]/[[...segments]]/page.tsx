import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowRight, ExternalLink, FileText, Globe2, ShieldCheck } from "lucide-react";
import { SearchBox } from "@/components/SearchBox";
import { SearchAnalytics } from "@/components/SearchAnalytics";
import { CountrySelector } from "@/components/CountrySelector";
import { CountryDirectory } from "@/components/CountryDirectory";
import { CompanyReviews } from "@/components/CompanyReviews";
import { Breadcrumbs, type BreadcrumbItem } from "@/components/Breadcrumbs";
import { GlobalCompanyCard } from "@/components/GlobalCompanyCard";
import { CompanyLogo } from "@/components/CompanyLogo";
import { LocalizedTemplateGenerator } from "@/components/LocalizedTemplateGenerator";
import { TrackedLink } from "@/components/TrackedLink";
import { AdSlot } from "@/components/AdSlot";
import { ReportForm } from "@/components/ReportForm";
import { countries, companiesForCountry, getCountry, getGlobalCompany, globalCategories, globalCompanies, publishedCountries } from "@/lib/global-data";
import { normalizeCountryCode } from "@/lib/country-catalog";
import { guides } from "@/lib/data";
import { getDictionary, isLocale, localePath, localizedAlternates, locales, t, type Locale } from "@/lib/i18n";
import { siteConfig } from "@/lib/site";
import { findKeywordTargets } from "@/lib/keyword-strategy";
import { getLocalizedCategoryHelp } from "@/lib/localized-category-help";
import { getPublishedCompanies, getPublishedCompany } from "@/lib/database-content";
import { categoryGuideSlugs, categorySeo, countryCategoryDetails, countrySeo, countrySupportDetails, guideEnhancements, guideIntentClusters } from "@/lib/seo-content";
import { staticInfoPages } from "@/components/StaticInfoPage";

type PageParams = { locale: string; segments?: string[] };
const staticNames = ["about", "contact", "privacy-policy", "terms", "disclaimer"] as const;
const localizedSoftwareSeo = {
  ta: {
    title: "மென்பொருள் ஆதரவு",
    description: "{country} நாட்டில் மென்பொருள் கணக்கு, சந்தா, பில்லிங் மற்றும் தொழில்நுட்ப சிக்கல்களுக்கான சரிபார்க்கப்பட்ட ஆதரவை கண்டறியுங்கள்.",
    intro: "மென்பொருள் மற்றும் இணையச் சேவைகளுக்கான அதிகாரப்பூர்வ கணக்கு, சந்தா, பில்லிங் மற்றும் தொழில்நுட்ப ஆதரவு வழிகளைப் பயன்படுத்துங்கள். கடவுச்சொல் அல்லது ஒருமுறை குறியீட்டைப் பகிர வேண்டாம்.",
    faqs: [["மென்பொருள் ஆதரவைத் தொடர்புகொள்வதற்கு முன் என்ன தயார் செய்ய வேண்டும்?", "தயாரிப்பு அல்லது சேவை பெயர், கணக்கு மின்னஞ்சல், பிழைச் செய்தி, பில்லிங் தேதி மற்றும் முந்தைய வழக்கு எண்ணைத் தயாராக வைத்திருங்கள். கடவுச்சொல் அல்லது ஒருமுறை குறியீட்டைப் பகிர வேண்டாம்."], ["கணக்கு அல்லது சந்தா உதவியை எங்கே கேட்க வேண்டும்?", "நிறுவனத்தின் அதிகாரப்பூர்வ உள்நுழைந்த உதவி மையம் அல்லது ஆதரவு பக்கத்தைப் பயன்படுத்தி கணக்கு, பில்லிங் அல்லது தொழில்நுட்ப உதவிக்கான சரியான வழியைத் தேர்ந்தெடுக்கவும்."]] as [string, string][]
  },
  hi: {
    title: "सॉफ्टवेयर और तकनीकी सहायता",
    description: "{country} में सॉफ्टवेयर खाते, सदस्यता, बिलिंग और तकनीकी समस्याओं के लिए सत्यापित सहायता पाएँ।",
    intro: "सॉफ्टवेयर और ऑनलाइन सेवाओं के लिए आधिकारिक खाता, सदस्यता, बिलिंग और तकनीकी सहायता माध्यमों का उपयोग करें। पासवर्ड या वन-टाइम कोड साझा न करें।",
    faqs: [["सॉफ्टवेयर सहायता से संपर्क करने से पहले क्या तैयार रखें?", "उत्पाद या सेवा का नाम, खाता ईमेल, त्रुटि संदेश, बिलिंग तारीख और मौजूदा केस नंबर तैयार रखें। पासवर्ड या वन-टाइम कोड साझा न करें।"], ["खाते या सदस्यता के लिए सहायता कहाँ माँगें?", "कंपनी के आधिकारिक साइन-इन सहायता केंद्र या सहायता पेज का उपयोग करें और खाता, बिलिंग या तकनीकी समस्या से संबंधित सही विकल्प चुनें।"]] as [string, string][]
  },
  fr: {
    title: "Assistance logiciels",
    description: "Trouvez en {country} une assistance vérifiée pour les comptes, abonnements, factures et problèmes techniques.",
    intro: "Utilisez les canaux officiels pour les comptes, abonnements, factures et problèmes techniques liés aux logiciels et services en ligne. Ne communiquez jamais un mot de passe ou un code à usage unique.",
    faqs: [["Que préparer avant de contacter l’assistance d’un logiciel ?", "Notez le nom du produit ou service, l’adresse e-mail du compte, le message d’erreur, la date de facturation et toute référence de dossier. Ne partagez jamais un mot de passe ou un code à usage unique."], ["Où demander de l’aide pour un compte ou un abonnement ?", "Utilisez le centre d’aide officiel après connexion ou la page d’assistance de l’entreprise, puis choisissez la rubrique compte, facturation ou assistance technique."]] as [string, string][]
  }
} as const;

export function generateStaticParams() {
  const publishedCategoryPaths = publishedCountries.flatMap((country) => globalCategories.filter((category) => globalCompanies.some((company) => company.country === country.code && company.category === category.slug)).map((category) => [country.code, "categories", category.slug]));
  const paths: string[][] = [[], ["guides"], ["search"], ["tools", "complaint-letter"], ...staticNames.map((name) => [name]), ...publishedCountries.map((country) => [country.code]), ...publishedCategoryPaths, ...globalCompanies.map((company) => [company.country, "companies", company.slug]), ...guides.map((guide) => ["guides", guide.slug])];
  return locales.flatMap((locale) => paths.map((segments) => ({ locale, segments })));
}

function pathFrom(segments: string[]) { return segments.length ? `/${segments.join("/")}` : ""; }
function ogLocale(locale: Locale) { return ({ en: "en_US", ta: "ta_IN", hi: "hi_IN", fr: "fr_FR" } as const)[locale]; }
function meta(locale: Locale, path: string, title: string, description: string, keywords?: string[], availableLocales: readonly Locale[] = locales): Metadata {
  const socialImage = `${siteConfig.url}/resolvenexa-logo.png`;
  return { title: { absolute: title }, description, keywords, alternates: localizedAlternates(locale, path, availableLocales), other: { "content-language": locale }, openGraph: { title, description, url: localePath(locale, path), locale: ogLocale(locale), siteName: siteConfig.name, type: "website", images: [{ url: socialImage, width: 1536, height: 1536, alt: "ResolveNexa logo" }] }, twitter: { card: "summary_large_image", title, description, images: [socialImage] } };
}

function companyPageTitle(locale: Locale, company: string, country: string) {
  if (locale === "en" && company === "Lenovo" && country === "United States") return "Lenovo US Customer Service, Warranty & Repair Status";
  if (locale === "en" && company === "Amazon" && country === "United States") return "Amazon Customer Service & Support in the US";
  if (locale === "en" && company === "LG India") return "Check LG Warranty in India & Track Repairs";
  if (locale === "en" && company === "FedEx") return "FedEx Customer Service, Tracking & Claims (US)";
  if (locale === "en" && company === "Royal Mail") return "Royal Mail Tracking & Missing Parcel Help";
  if (locale === "en" && company === "UPS") return "UPS Customer Service, Tracking & Claims (US)";
  if (locale === "en" && company === "State Bank of India") return "SBI CRCF Complaint & Customer Care India";
  if (locale === "en" && company === "IRCTC") return "IRCTC eQuery, Refund & TDR Support";
  if (locale === "en" && company === "Dell" && country === "United States") return "Dell US Warranty Check & Repair Status";
  if (locale === "en" && company === "Dell India") return "Dell Warranty Check India & Repair Status";
  if (locale === "en" && company === "HP India") return "HP Warranty Check & Repair Support India";
  if (locale === "en" && company === "Lenovo India") return "Lenovo Warranty & Repair Status India";
  if (locale === "en" && company === "Samsung India") return "Samsung Repair Status & Support India";
  if (locale === "en" && company === "Apple India") return "Apple India Repair Status & Support";
  if (locale === "en" && company === "PhonePe") return "PhonePe Failed Transaction & Payment Help";
  if (locale === "en" && company === "Google Pay India") return "Google Pay Failed Transaction Help India";
  if (locale === "en" && company === "Paytm") return "Paytm Refund Pending & Payment Support";
  if (locale === "en" && company === "Airtel India") return "Airtel Broadband Complaint & Support India";
  if (locale === "en" && company === "Jio") return "Jio Complaint Status & Customer Support";
  if (locale === "en" && company === "Flipkart") return "Flipkart Refund Not Received Help India";
  if (locale === "en" && company === "Meesho") return "Meesho Return Rejected & Refund Help";
  if (locale === "en" && company === "India Post") return "India Post Tracking Not Updating Help";
  if (locale === "en" && company === "Amazon India") return "Amazon India Return, Refund & Order Help";
  return locale === "en" ? `${company} Customer Care & Support — ${country}` : locale === "ta" ? `${company} வாடிக்கையாளர் சேவை மற்றும் ஆதரவு — ${country}` : locale === "hi" ? `${company} ग्राहक सेवा और सहायता — ${country}` : `Service client ${company} — ${country}`;
}

const clickFocusedCompanyDescriptions: Record<string, string> = {
  "us:lenovo": "Find official Lenovo US customer service for device problems, warranty checks, repair status, and help with a Lenovo.com order.",
  "us:amazon": "Find official Amazon US customer service links and practical help for orders, missing packages, returns, refunds and unresolved support cases.",
  "in:lg-india": "Check LG India warranty terms with your model, serial number and invoice. Use official LG links to book a repair or check your service request status.",
  "us:fedex": "Find official FedEx US customer service, tracking help and claims guidance for delayed, missing, damaged or delivered-but-not-received packages.",
  "gb:royal-mail": "Find official Royal Mail customer service, tracking and missing-parcel guidance, including the correct route for retail orders and claims.",
  "us:ups": "Find official UPS US customer service, tracking and claim links for missing, delayed or damaged packages, plus claim follow-up guidance.",
  "in:sbi": "Use SBI's official CRCF complaint form, check complaint-status options and find verified customer-care routes for transaction, card and digital-banking issues.",
  "in:irctc": "Submit or track an IRCTC eQuery through the official portal. Find the next step for ticket cancellation, TDR filing, or a pending refund.",
  "us:dell": "Check Dell US warranty coverage with your Service Tag, track an existing repair or find the official route for help with a Dell device or order.",
  "in:dell": "Check Dell warranty coverage in India using your Service Tag. Find official Dell links to start an eligible repair or track an existing service request.",
  "in:hp": "Check an HP warranty in India, start an official repair and follow repair status using verified HP Support routes.",
  "in:lenovo": "Check Lenovo warranty and repair status in India using official warranty-lookup and repair-tracking links.",
  "in:samsung": "Track your Samsung India repair with your Service Request Number. Find the official tracker, where to look for your reference, and how to get help if it is missing.",
  "in:apple": "Start an Apple India repair, find the Case or Repair ID and check current repair status through official Apple Support.",
  "in:phonepe": "Find official PhonePe help when a transaction failed after money was deducted, including ticket and grievance follow-up steps.",
  "in:google-pay": "Use verified Google Pay India support for a failed transaction complaint, ticket follow-up and payment-status help.",
  "in:paytm": "Check a pending Paytm refund through official transaction support and follow up with the existing ticket reference.",
  "in:airtel": "Use official Airtel India broadband complaint and escalation routes for outages, billing or connection issues.",
  "in:jio": "Find official Jio complaint routes and use the service-request or complaint docket number to follow the case status.",
  "in:flipkart": "Use Flipkart's official order-linked help when a refund is not received, a return is pending or an order issue remains unresolved.",
  "in:meesho": "Use Meesho's official order-linked Help Centre when a return is rejected or a refund remains pending.",
  "in:india-post": "Use official India Post tracking and complaint routes when tracking is not updating or an article is delayed.",
  "in:amazon": "Use Amazon India's signed-in order support for rejected returns, missing refunds, delivery issues and unresolved order help."
};

function localizedCompanySummary(locale: Locale, company: string, country: string, englishSummary: string) {
  if (locale === "en") return englishSummary;
  if (locale === "ta") return `${country} நாட்டிற்கான ${company} நிறுவனத்தின் சரிபார்க்கப்பட்ட அதிகாரப்பூர்வ ஆதரவு இணைப்புகளையும் கிடைக்கும் தொடர்பு வழிகளையும் கண்டறியுங்கள்.`;
  if (locale === "hi") return `${country} में ${company} के सत्यापित आधिकारिक सहायता लिंक और उपलब्ध संपर्क माध्यम पाएँ।`;
  return `Trouvez les liens d’assistance officiels vérifiés de ${company} pour ${country} et les moyens de contact disponibles.`;
}

const companySectionLabels = {
  en: { common: "Common customer issues", refund: "Refund and cancellation information", replacement: "Replacement information", delivery: "Delivery and tracking help", billing: "Billing and payment support", warranty: "Warranty and repair information", relatedCompanies: "Related company support", countryDirectory: "Country support directory", categoryDirectory: "Category support directory" },
  ta: { common: "பொதுவான வாடிக்கையாளர் பிரச்சினைகள்", refund: "பணத்திருப்பி மற்றும் ரத்து தகவல்", replacement: "மாற்றீட்டு தகவல்", delivery: "டெலிவரி மற்றும் டிராக்கிங் உதவி", billing: "பில்லிங் மற்றும் கட்டண உதவி", warranty: "உத்தரவாதம் மற்றும் பழுதுபார்ப்பு தகவல்", relatedCompanies: "தொடர்புடைய நிறுவன ஆதரவு", countryDirectory: "நாட்டு ஆதரவு அடைவு", categoryDirectory: "பிரிவு ஆதரவு அடைவு" },
  hi: { common: "सामान्य ग्राहक समस्याएँ", refund: "रिफंड और रद्दीकरण जानकारी", replacement: "बदलने की जानकारी", delivery: "डिलीवरी और ट्रैकिंग सहायता", billing: "बिलिंग और भुगतान सहायता", warranty: "वारंटी और मरम्मत जानकारी", relatedCompanies: "संबंधित कंपनी सहायता", countryDirectory: "देश सहायता निर्देशिका", categoryDirectory: "श्रेणी सहायता निर्देशिका" },
  fr: { common: "Problèmes fréquents", refund: "Informations sur les remboursements et annulations", replacement: "Informations sur le remplacement", delivery: "Aide à la livraison et au suivi", billing: "Assistance facturation et paiement", warranty: "Informations sur la garantie et la réparation", relatedCompanies: "Assistance d’entreprises associées", countryDirectory: "Annuaire d’assistance du pays", categoryDirectory: "Annuaire de la catégorie" }
} as const;

export async function generateMetadata({ params }: { params: Promise<PageParams> }): Promise<Metadata> {
  const p = await params; if (!isLocale(p.locale)) return {}; const locale = p.locale; const d = getDictionary(locale); const s = p.segments || []; const path = pathFrom(s); const allCompanies = await getPublishedCompanies();
  if (!s.length) return meta(locale, "", d.seo.homeTitle, d.seo.homeDescription, undefined, []);
  if (s.length === 1 && getCountry(s[0])) { const entry = getCountry(s[0])!; const country = d.countries[s[0]] || entry.name; const seo = locale === "en" ? countrySeo[s[0] as keyof typeof countrySeo] : undefined; const result = meta(locale, path, `${seo?.seoTitle || t(d.directory.title, { country })} | ResolveNexa`, seo?.description || t(d.directory.intro, { country })); if (!allCompanies.some((item) => item.country === s[0])) result.robots = { index: false, follow: true }; return result; }
  if (s.length === 3 && s[1] === "categories") { const category = d.categories[s[2]] || globalCategories.find((item) => item.slug === s[2]); const seo = categorySeo[s[2]]; const softwareSeo = s[2] === "software-technology" && locale !== "en" ? localizedSoftwareSeo[locale] : undefined; const entry = getCountry(s[0]); const country = entry ? d.countries[s[0]] || entry.name : ""; if (category && country) { const indiaBanking = locale === "en" && s[0] === "in" && s[2] === "banking"; const categoryDescription = indiaBanking ? "Find verified bank complaint, failed-transaction and escalation routes in India, with practical guides and official sources." : locale === "en" ? `${seo?.metaDescription || `Find verified ${category.name.toLowerCase()} support routes and practical issue guides`} in ${country}.` : softwareSeo ? t(softwareSeo.description, { country }) : locale === "ta" ? `${country} நாட்டில் ${category.name} நிறுவனங்களுக்கான சரிபார்க்கப்பட்ட ஆதரவு வழிகளையும் வழிகாட்டிகளையும் கண்டறியுங்கள்.` : locale === "hi" ? `${country} में ${category.name} कंपनियों के सत्यापित सहायता मार्ग और उपयोगी गाइड पाएँ।` : `Trouvez les services officiels vérifiés et les guides ${category.name} disponibles en ${country}.`; const categoryTitle = indiaBanking ? "Bank Complaint Escalation in India | ResolveNexa" : locale === "en" && seo ? `${seo.title} in ${country} | ResolveNexa` : `${softwareSeo?.title || category.name} — ${country} | ResolveNexa`; const categoryKeywords = locale === "en" ? [...(seo?.keywords || []), ...(indiaBanking ? ["bank complaint escalation India"] : [])] : undefined; const result = meta(locale, path, categoryTitle, categoryDescription, categoryKeywords); if (!allCompanies.some((item) => item.country === s[0] && item.category === s[2])) result.robots = { index: false, follow: true }; return result; } }
  if (s.length === 3 && s[1] === "companies") {
    const company = await getPublishedCompany(s[0], s[2]);
    const entry = getCountry(s[0]);
    const country = entry ? d.countries[s[0]] || entry.name : "";
    if (company && country) {
      const hasVerifiedPhone = Boolean(company.phone || company.tollFree || company.technicalSupportPhone || company.salesSupportPhone);
      const keywords = [`${company.name} customer service`, `${company.name} customer support`, `${company.name} help center`, country];
      if (hasVerifiedPhone) keywords.push(`${company.name} contact number`);
      if (company.country === "in" && company.slug === "sbi") keywords.push("SBI complaint status", "SBI CRCF complaint", "SBI failed transaction complaint", "SBI money deducted but transaction failed", "SBI complaint escalation");
      if (company.country === "in" && company.slug === "irctc") keywords.push("IRCTC refund not received", "IRCTC refund status", "IRCTC TDR status", "IRCTC eQuery complaint", "IRCTC ticket cancellation refund");
      if (company.country === "in" && company.slug === "lg-india") keywords.push("LG warranty India support", "LG warranty check India", "LG warranty check serial number India", "LG India warranty repair", "LG warranty claim India", "LG warranty claim rejected", "LG warranty replacement India", "LG repair booking India", "LG repair request India", "LG repair status India", "LG warranty customer care", "LG service request status", "LG service request tracking", "LG authorized service center India", "LG TV warranty India", "LG washing machine warranty India", "LG refrigerator repair India", "LG AC service request India", "LG appliance repair status", "LG warranty complaint India");
      if (company.country === "in" && company.slug === "amazon") keywords.push("Amazon India refund not received", "Amazon package delivered but not received India", "Amazon India customer support not responding", "Amazon return rejected India");
      if (company.country === "in" && company.slug === "dell") keywords.push("Dell India warranty repair");
      if (company.country === "in" && company.slug === "hp") keywords.push("HP warranty check India");
      if (company.country === "in" && company.slug === "lenovo") keywords.push("Lenovo warranty status India");
      if (company.country === "in" && company.slug === "samsung") keywords.push("Samsung repair status India");
      if (company.country === "in" && company.slug === "apple") keywords.push("Apple India repair status");
      if (company.country === "in" && company.slug === "phonepe") keywords.push("PhonePe money deducted transaction failed");
      if (company.country === "in" && company.slug === "google-pay") keywords.push("Google Pay failed transaction complaint");
      if (company.country === "in" && company.slug === "paytm") keywords.push("Paytm refund pending");
      if (company.country === "in" && company.slug === "airtel") keywords.push("Airtel broadband complaint");
      if (company.country === "in" && company.slug === "jio") keywords.push("Jio complaint status");
      if (company.country === "in" && company.slug === "flipkart") keywords.push("Flipkart refund not received");
      if (company.country === "in" && company.slug === "meesho") keywords.push("Meesho return rejected");
      if (company.country === "in" && company.slug === "india-post") keywords.push("India Post tracking not updating");
      if (company.country === "us" && company.slug === "fedex") keywords.push("FedEx tracking not updating", "FedEx delivered but not received", "FedEx package not delivered", "FedEx claim", "FedEx customer service number");
      if (company.country === "us" && company.slug === "ups") keywords.push("UPS package not received");
      if (company.country === "us" && company.slug === "dhl-express") keywords.push("DHL shipment delayed");
      const companyTitle = `${companyPageTitle(locale, company.name, country)} | ResolveNexa`;
      const companyDescription = locale === "en"
        ? clickFocusedCompanyDescriptions[`${company.country}:${company.slug}`] || `Find verified ${company.name} customer support in ${country}, official contact channels, common issue help and complaint guidance.`
        : localizedCompanySummary(locale, company.name, country, company.summary);
      const result = meta(locale, path, companyTitle, companyDescription, locale === "en" ? keywords : undefined, locale === "en" ? ["en"] : []);
      if (locale !== "en") result.robots = { index: false, follow: true };
      return result;
    }
  }
  if (s[0] === "guides") { const guide = s[1] ? d.guides.items[s[1]] : null; const original = s[1] ? guides.find((item) => item.slug === s[1]) : null; const result = meta(locale, path, guide ? `${guide.title} | ResolveNexa` : `${d.guides.title} | ResolveNexa`, guide?.description || d.guides.intro, locale === "en" ? original?.keywords : undefined, locale === "en" ? ["en"] : []); if (locale !== "en") result.robots = { index: false, follow: true }; return result; }
  if (s.join("/") === "tools/complaint-letter") return meta(locale, path, d.generator.seoTitle, d.generator.seoDescription, ["free complaint letter generator", "customer complaint email template", "refund request email template", "billing dispute letter"]);
  if (staticNames.includes(s[0] as typeof staticNames[number])) { const key = s[0] === "privacy-policy" ? "privacy" : s[0] as keyof typeof d.static; const [title, description] = d.static[key]; const result = meta(locale, path, `${title} | ResolveNexa`, description, undefined, locale === "en" ? ["en"] : []); if (locale !== "en") result.robots = { index: false, follow: true }; return result; }
  if (s[0] === "search") { const result = meta(locale, path, `${d.nav.search} | ResolveNexa`, d.home.searchPlaceholder); result.robots = { index: false, follow: true }; return result; }
  return {};
}

export default async function LocalizedPage({ params, searchParams }: { params: Promise<PageParams>; searchParams: Promise<{ q?: string; country?: string; category?: string; support?: string }> }) {
  const p = await params; if (!isLocale(p.locale)) notFound(); const locale = p.locale; const d = getDictionary(locale); const s = p.segments || [];
  if (!s.length) return <Home locale={locale} />;
  if (s.length === 1 && getCountry(s[0])) return <Country locale={locale} code={s[0]} />;
  if (s.length === 3 && s[1] === "categories") return <Category locale={locale} countryCode={s[0]} slug={s[2]} />;
  if (s.length === 3 && s[1] === "companies") return <Company locale={locale} countryCode={s[0]} slug={s[2]} />;
  if (s.join("/") === "tools/complaint-letter") return <Generator locale={locale} />;
  if (s[0] === "guides" && s.length === 1) return <Guides locale={locale} />;
  if (s[0] === "guides" && s.length === 2) return <Guide locale={locale} slug={s[1]} />;
  if (s[0] === "search" && s.length === 1) { const filters = await searchParams; return <Search locale={locale} query={filters.q || ""} country={filters.country || ""} category={filters.category || ""} support={filters.support || ""} />; }
  if (s.length === 1 && staticNames.includes(s[0] as typeof staticNames[number])) return <Static locale={locale} name={s[0] as typeof staticNames[number]} />;
  notFound();
}

async function Home({ locale }: { locale: Locale }) {
  const d = getDictionary(locale);
  const allCompanies = await getPublishedCompanies();
  const countryDirectoryCopy = ({
    en: { eyebrow: "Worldwide country directory", title: "Choose your country", subtitle: "Browse every country in the ResolveNexa directory. Country pages without verified company listings clearly show the current coverage.", panelTitle: "Support for every country", panelText: "Choose from the complete ISO country directory. We publish company contact details only after verifying country-specific official sources.", browse: "Browse all countries" },
    ta: { eyebrow: "உலகளாவிய நாடுகள் அடைவு", title: "உங்கள் நாட்டைத் தேர்ந்தெடுக்கவும்", subtitle: "ResolveNexa அடைவில் உள்ள அனைத்து நாடுகளையும் பாருங்கள். சரிபார்க்கப்பட்ட நிறுவனப் பட்டியல்கள் இல்லாத நாட்டுப் பக்கங்கள் தற்போதைய கவரேஜை தெளிவாகக் காட்டும்.", panelTitle: "ஒவ்வொரு நாட்டிற்குமான ஆதரவு", panelText: "முழுமையான ISO நாடுகள் அடைவிலிருந்து தேர்ந்தெடுக்கவும். நாடு சார்ந்த அதிகாரப்பூர்வ ஆதாரங்களைச் சரிபார்த்த பிறகே நிறுவனத் தொடர்புகளை வெளியிடுகிறோம்.", browse: "அனைத்து நாடுகளையும் பாருங்கள்" },
    hi: { eyebrow: "विश्वव्यापी देश निर्देशिका", title: "अपना देश चुनें", subtitle: "ResolveNexa निर्देशिका में सभी देशों को देखें। जिन देश पृष्ठों पर सत्यापित कंपनी सूची उपलब्ध नहीं है, वहाँ मौजूदा कवरेज स्पष्ट रूप से बताया जाता है।", panelTitle: "हर देश के लिए सहायता", panelText: "पूरी ISO देश निर्देशिका से चुनें। हम देश-विशिष्ट आधिकारिक स्रोत सत्यापित करने के बाद ही कंपनी संपर्क प्रकाशित करते हैं।", browse: "सभी देश देखें" },
    fr: { eyebrow: "Annuaire mondial des pays", title: "Choisissez votre pays", subtitle: "Parcourez tous les pays de l’annuaire ResolveNexa. Les pages sans entreprise vérifiée indiquent clairement la couverture disponible.", panelTitle: "Une assistance pour chaque pays", panelText: "Choisissez dans l’annuaire ISO complet. Nous publions les coordonnées d’une entreprise uniquement après vérification des sources officielles propres au pays.", browse: "Parcourir tous les pays" }
  } as const)[locale];
  const directoryCountries = countries.map((country) => ({ code: country.code, iso2: country.iso2, flag: country.flag, name: d.countries[country.code] || country.name })).sort((a, b) => a.name.localeCompare(b.name, d.htmlLang));
  const issueSection = ({
    en: { title: "How can we help you today?", subtitle: "Find practical steps to resolve common customer support issues.", labels: ["Refund not received", "Order delivered but not received", "Payment failed, money deducted", "Tracking number not working", "Return request rejected", "Customer support not responding", "Account locked", "Warranty or repair issue"] },
    ta: { title: "இன்று உங்களுக்கு எப்படி உதவலாம்?", subtitle: "பொதுவான வாடிக்கையாளர் ஆதரவு பிரச்சினைகளைத் தீர்க்க நடைமுறை வழிகளைப் பெறுங்கள்.", labels: ["பணத்திருப்பி கிடைக்கவில்லை", "டெலிவரி எனக் காட்டுகிறது, ஆனால் ஆர்டர் கிடைக்கவில்லை", "பணம் செலுத்தல் தோல்வி, தொகை பிடிக்கப்பட்டது", "டிராக்கிங் எண் வேலை செய்யவில்லை", "ரிட்டர்ன் கோரிக்கை நிராகரிக்கப்பட்டது", "வாடிக்கையாளர் ஆதரவு பதிலளிக்கவில்லை", "கணக்கு பூட்டப்பட்டுள்ளது", "உத்தரவாதம் அல்லது பழுதுபார்ப்பு பிரச்சினை"] },
    hi: { title: "आज हम आपकी कैसे मदद कर सकते हैं?", subtitle: "सामान्य ग्राहक सहायता समस्याओं को हल करने के व्यावहारिक चरण खोजें।", labels: ["रिफंड प्राप्त नहीं हुआ", "ऑर्डर डिलीवर दिखा रहा है, लेकिन मिला नहीं", "भुगतान विफल, पैसे कट गए", "ट्रैकिंग नंबर काम नहीं कर रहा", "वापसी अनुरोध अस्वीकार हुआ", "ग्राहक सहायता जवाब नहीं दे रही", "खाता लॉक है", "वारंटी या मरम्मत की समस्या"] },
    fr: { title: "Comment pouvons-nous vous aider aujourd’hui ?", subtitle: "Trouvez des étapes pratiques pour résoudre les problèmes courants de service client.", labels: ["Remboursement non reçu", "Commande indiquée livrée mais non reçue", "Paiement échoué, montant débité", "Numéro de suivi non fonctionnel", "Demande de retour refusée", "Service client sans réponse", "Compte verrouillé", "Problème de garantie ou de réparation"] }
  } as const)[locale];
  const issuePaths = ["refund-not-received", "package-delivered-not-received", "payment-failed-money-deducted", "tracking-number-not-working", "how-to-request-a-refund", "customer-support-not-responding", "account-locked-support", "request-warranty-replacement"];
  const websiteLd = { "@context": "https://schema.org", "@type": "WebSite", name: siteConfig.name, url: `${siteConfig.url}/${locale}`, inLanguage: d.htmlLang, potentialAction: { "@type": "SearchAction", target: `${siteConfig.url}/${locale}/search?q={search_term_string}`, "query-input": "required name=search_term_string" } };
  return <><section className="hero"><div className="shell hero-grid"><div><span className="kicker"><Globe2 size={15} /> {d.home.kicker}</span><h1>{d.home.h1}</h1><p>{d.home.intro}</p><SearchBox locale={locale} /><div className="popular"><span>{d.home.tryLabel}</span>{["Dell customer care number", "Amazon refund help", "Laptop warranty support"].map((problem) => <Link href={`${localePath(locale, "/search")}?q=${encodeURIComponent(problem)}`} key={problem}>{problem}</Link>)}</div></div><div className="hero-panel country-directory-promo"><div className="hero-panel-head"><span>{d.home.countries}</span><strong>{countries.length} ISO countries</strong></div><Globe2 className="country-directory-promo-icon" size={38} aria-hidden="true" /><h2>{countryDirectoryCopy.panelTitle}</h2><p>{countryDirectoryCopy.panelText}</p><a className="button" href="#country-directory">{countryDirectoryCopy.browse} <ArrowRight size={16} /></a><div className="safety-card"><ShieldCheck /><span><b>{d.home.officialFirst}</b><small>{d.home.verificationNote}</small></span></div></div></div></section>
    <section className="section soft"><div className="shell"><SectionHead eyebrow={d.home.browseEyebrow} title={d.home.browseTitle} text={d.home.browseText} /><div className="company-grid">{allCompanies.slice(0, 6).map((company) => <GlobalCompanyCard locale={locale} company={company} key={`${company.country}-${company.slug}`} />)}</div></div></section>
    <section className="section"><div className="shell"><SectionHead eyebrow={d.home.categoryEyebrow} title={d.home.categoryTitle} /><div className="category-grid">{globalCategories.map((category) => { const item = d.categories[category.slug] || category; return <Link className="category-card" href={`${localePath(locale, "/search")}?category=${category.slug}`} key={category.slug}><span className="category-icon blue">{category.icon}</span><span><b>{item.name}</b><small>{item.description}</small></span><ArrowRight /></Link>; })}</div></div></section>
    <section className="section soft"><div className="shell"><SectionHead eyebrow={d.home.problemsEyebrow} title={issueSection.title} text={issueSection.subtitle} /><div className="issue-link-grid">{issueSection.labels.map((label, index) => <Link href={localePath(locale, `/guides/${issuePaths[index]}`)} className="issue-link-item" key={issuePaths[index]}><span>{label}</span><ArrowRight size={16} aria-hidden="true" /></Link>)}</div></div></section>
    <section className="section"><div className="shell"><SectionHead eyebrow={d.home.toolsEyebrow} title={d.home.toolsTitle} /><div className="tool-grid"><Link href={localePath(locale, "/tools/complaint-letter")} className="tool-card"><span><FileText /></span><h3>{d.generator.h1}</h3><p>{d.generator.seoDescription}</p><b>{d.home.openTool} <ArrowRight size={15} /></b></Link></div></div></section>
    <section className="section soft"><div className="shell"><SectionHead eyebrow={d.guides.title} title={d.guides.intro} /><GuideCards locale={locale} limit={6} /></div></section>
    <section className="section country-directory-section" id="country-directory"><div className="shell"><SectionHead eyebrow={countryDirectoryCopy.eyebrow} title={countryDirectoryCopy.title} text={countryDirectoryCopy.subtitle} /><CountryDirectory locale={locale} items={directoryCountries} /></div></section>
    <section className="section"><div className="shell faq-wrap"><div><span className="eyebrow">{d.home.faqEyebrow}</span><h2>{d.home.faqTitle}</h2></div><Faqs items={d.faqs} /></div></section><script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(websiteLd) }} /></>;
}

async function Country({ locale, code }: { locale: Locale; code: string }) {
  const d = getDictionary(locale);
  const country = getCountry(code);
  if (!country) notFound();
  const countryName = d.countries[code] || country.name;
  const companies = (await getPublishedCompanies()).filter((item) => item.country === code);
  const seo = locale === "en" ? countrySeo[code as keyof typeof countrySeo] : undefined;
  const detail = locale === "en" ? countrySupportDetails[code as keyof typeof countrySupportDetails] : undefined;
  const faq = detail?.faqs || d.faqs.slice(0, 3);
  return <>
    <Hero locale={locale} currentPath={`/${code}`} crumbs={[{ label: countryName }]} eyebrow={`${country.flag} · ${countryName}`} title={seo?.h1 || t(d.directory.title, { country: countryName })} text={seo?.intro.join(" ") || t(d.directory.intro, { country: countryName })}>
      <div className="country-hero-tools"><CountrySelector locale={locale} value={code} /><SearchBox locale={locale} compact country={code} /></div>
    </Hero>
    {detail && <section className="section soft"><article className="shell prose-page"><h2>{detail.title}</h2>{detail.paragraphs.map((paragraph) => <p key={paragraph}>{paragraph}</p>)}<h2>Before contacting support</h2><ul>{detail.checklist.map((item) => <li key={item}>{item}</li>)}</ul><h2>Official consumer and complaint resources</h2>{detail.officialSources.map((source) => <p key={source.url}><a href={source.url} target="_blank" rel="noopener noreferrer">{source.label} <ExternalLink size={14} /></a><br /><small>{source.note}</small></p>)}</article></section>}
    <section className="section"><div className="shell"><SectionHead eyebrow={d.directory.browseCompanies} title={d.directory.verifiedGuides} text={`${companies.length} ${t(d.directory.published, { country: countryName })}`} />{companies.length ? <div className="company-grid">{companies.map((company) => <GlobalCompanyCard locale={locale} company={company} key={company.slug} />)}</div> : <div className="content-card unsupported-country"><h2>No verified company support data yet</h2><p>ResolveNexa supports {countryName} in the global country catalog, but no country-specific company contact information has been verified. We will not reuse another country&apos;s phone numbers or policies.</p><Link className="button small" href={`${localePath(locale, "/search")}?country=${code}`}>Search global guides</Link></div>}</div></section>
    {companies.length > 0 && <section className="section soft"><div className="shell"><SectionHead eyebrow={d.directory.browseCategory} title={t(d.directory.categoryTitle, { country: countryName })} /><div className="category-grid">{globalCategories.filter((category) => companies.some((company) => company.category === category.slug)).map((category) => { const item = d.categories[category.slug] || category; return <Link className="category-card" href={localePath(locale, `/${code}/categories/${category.slug}`)} key={category.slug}><span className="category-icon blue">{category.icon}</span><span><b>{item.name}</b><small>{item.description}</small></span><ArrowRight /></Link>; })}</div></div></section>}
    <section className="section"><div className="shell"><SectionHead eyebrow={d.directory.guidance} title={d.directory.guideTitle} /><GuideCards locale={locale} limit={3} /></div></section>
    <section className="section soft"><div className="shell faq-wrap"><span className="eyebrow">FAQ</span><h2>{t(d.directory.faqTitle, { country: countryName })}</h2><Faqs items={faq} /></div></section>
  </>;
}

async function Category({ locale, countryCode, slug }: { locale: Locale; countryCode: string; slug: string }) {
  const d = getDictionary(locale); const country = getCountry(countryCode); const cat = d.categories[slug] || globalCategories.find((item) => item.slug === slug); if (!country || !cat) notFound(); const countryName = d.countries[countryCode] || country.name; const items = (await getPublishedCompanies()).filter((item) => item.country === countryCode && item.category === slug); const seo = locale === "en" ? categorySeo[slug] : undefined; const softwareSeo = slug === "software-technology" && locale !== "en" ? localizedSoftwareSeo[locale] : undefined; const detail = locale === "en" ? countryCategoryDetails[`${countryCode}:${slug}`] : undefined;
  const candidateHelp = getLocalizedCategoryHelp(locale, countryCode, slug);
  const localizedHelp = candidateHelp && items.some((company) =>
    candidateHelp.directoryLink.path.split("#")[0] === `/${company.country}/companies/${company.slug}`
  ) ? candidateHelp : undefined;
  const faq: [string, string][] = localizedHelp ? [localizedHelp.faq] : seo?.faqs || softwareSeo?.faqs || [[t(d.category.faqTitle, { category: cat.name }), d.company.escalationText], [d.company.complaintTitle, d.company.complaintSteps.join(" ")]];
  const localizedHelpSection = localizedHelp && <section className="section soft">
    <article className="shell prose-page">
      <h2>{localizedHelp.heading}</h2>
      <ol>{localizedHelp.steps.map((step) => <li key={step}>{step}</li>)}</ol>
      <p><Link href={localePath("en", localizedHelp.directoryLink.path)} hrefLang="en">
        {localizedHelp.directoryLink.label} ({locale === "ta" ? "ஆங்கிலம்" : locale === "hi" ? "अंग्रेज़ी" : "anglais"})
      </Link></p>
    </article>
  </section>;
  const indiaBanking = locale === "en" && countryCode === "in" && slug === "banking";
  const title = indiaBanking ? "Bank Complaint Escalation in India" : seo ? `${seo.title} in ${countryName}` : `${softwareSeo?.title || cat.name} — ${countryName}`;
  const intro = indiaBanking ? "Use verified bank channels for failed transactions, billing disputes and complaint escalation. Keep the original complaint reference and never disclose a PIN, CVV, password or OTP." : seo ? `${seo.intro} Browse verified company support options available for ${countryName}.` : softwareSeo?.intro || cat.description;
  return <><Hero locale={locale} currentPath={`/${countryCode}/categories/${slug}`} crumbs={[{ label: countryName, href: localePath(locale, `/${countryCode}`) }, { label: cat.name }]} eyebrow={countryName} title={title} text={intro} /><section className="section"><div className="shell"><SectionHead eyebrow={d.category.directory} title={t(d.category.listings, { category: cat.name })} /><div className="company-grid">{items.map((company) => <GlobalCompanyCard locale={locale} company={company} key={company.slug} />)}</div>{!items.length && <div className="content-card"><h2>{d.category.emptyTitle}</h2><p>{d.category.emptyText}</p></div>}</div></section>{localizedHelpSection}{detail && <section className="section soft"><article className="shell prose-page"><h2>{detail.title}</h2>{detail.paragraphs.map((paragraph) => <p key={paragraph}>{paragraph}</p>)}{detail.sections.map((section) => <section key={section.heading}><h2>{section.heading}</h2><p>{section.body}</p></section>)}<h2>Practical issue guides</h2><ul>{detail.guideSlugs.map((guideSlug) => { const guide = d.guides.items[guideSlug]; return guide ? <li key={guideSlug}><Link href={localePath(locale, `/guides/${guideSlug}`)}>{guide.title}</Link></li> : null; })}</ul><h2>Official escalation sources</h2>{detail.officialSources.map((source) => <p key={source.url}><a href={source.url} target="_blank" rel="noopener noreferrer">{source.label} <ExternalLink size={14} /></a><br /><small>{source.note}</small></p>)}</article></section>}<section className="section soft"><div className="shell"><SectionHead eyebrow={d.category.relevant} title={t(d.category.resolve, { category: cat.name })} /><GuideCards locale={locale} slugs={categoryGuideSlugs[slug]} limit={3} /></div></section><section className="section"><div className="shell faq-wrap"><h2>{t(d.category.faqTitle, { category: cat.name })}</h2><Faqs items={faq} /></div></section></>;
}

function companyPreparationItems(category: string) {
  const common = ["A short timeline of the issue and the outcome you want", "Previous official support case or complaint references"];
  const categoryItems: Record<string, string[]> = {
    "e-commerce": ["Order number, seller name and payment record", "Delivery, cancellation, return or refund screenshots"],
    electronics: ["Model, serial number, proof of purchase and software version", "Diagnostic, repair or service-centre records"],
    telecom: ["Affected service, billing period and broad location", "Service-request, recharge or complaint references"],
    banking: ["Transaction date, amount and reference with account details masked", "Relevant statement or merchant evidence—never a PIN, CVV, password or OTP"],
    travel: ["Booking reference, supplier or platform and payment record", "Fare terms, cancellation confirmation or disruption notice"],
    "home-appliances": ["Model, serial number, invoice and installation date", "Error code, photos and service job sheets"],
    "courier-delivery": ["Tracking number, sender and recipient details", "Proof of posting, value, delivery scan or damage photos"],
    "software-technology": ["Product, account email, device and exact error message", "Billing date, subscription record and current case number"]
  };
  return [...(categoryItems[category] || ["Order, account, booking or service reference", "Receipts, screenshots and relevant correspondence"]), ...common];
}

const companySupportActions: Record<string, {
  heading: { id: string; title: string };
  links: { source: string; label: string; hint: string }[];
}> = {
  "us:usps": {
    heading: { id: "usps-missing-mail-actions", title: "Find missing USPS mail or follow up on a delivery" },
    links: [
      { source: "USPS Missing Mail", label: "Check USPS tracking and Missing Mail search options", hint: "Start with the latest scan. If the item is still missing, use USPS’s search instructions and have the mailing date, tracking number and package description ready." },
      { source: "USPS Email Us", label: "Contact USPS about a delivery problem", hint: "Choose the closest issue in USPS’s help form. If you already contacted USPS, keep the original case confirmation handy for follow-up." }
    ]
  },
  "ca:canada-post": {
    heading: { id: "canada-post-missing-parcel-actions", title: "Track a Canada Post parcel or report it missing" },
    links: [
      { source: "Canada Post tracking", label: "Check Canada Post tracking", hint: "Check the most recent scan and expected delivery date. If tracking says delivered, look for any delivery details or notice." },
      { source: "Canada Post delivered but missing guidance", label: "Get help when Canada Post shows delivered", hint: "Check the delivery address and any safe location or notice first. If the parcel is still missing, follow the instructions for the shipment type." },
      { source: "Canada Post Support", label: "Find service ticket help from Canada Post", hint: "Choose the support topic for your shipment. Save any service ticket number for follow-up." }
    ]
  },
  "au:australia-post": {
    heading: { id: "australia-post-parcel-actions", title: "Track an Australia Post parcel or report a delivery problem" },
    links: [
      { source: "Australia Post tracking", label: "Track a parcel with Australia Post", hint: "Use the tracking number to check the latest scan and estimated delivery date." },
      { source: "Australia Post delayed parcel guidance", label: "Get help with a parcel running late", hint: "If you’re receiving the parcel, check with the sender first. Use the official enquiry route if the sender cannot help and the parcel meets Australia Post’s enquiry conditions." },
      { source: "Australia Post delivered but missing guidance", label: "Report a parcel marked delivered but missing", hint: "Check the location and any delivery photo before opening an enquiry. Keep the tracking number and the existing case reference if you already contacted Australia Post." }
    ]
  },
  "in:lenovo": {
    heading: { id: "lenovo-india-warranty-actions", title: "Check Lenovo India warranty or repair status" },
    links: [
      { source: "Lenovo India warranty lookup", label: "Check Lenovo India warranty coverage", hint: "Use the device serial number to identify your product and check the coverage shown." },
      { source: "Lenovo India repair-status check", label: "Track an existing Lenovo India repair", hint: "Have the repair ticket, serial number or IMEI ready. If the tracker shows no result, keep your repair confirmation for Lenovo Support." }
    ]
  },
  "in:apple": {
    heading: { id: "apple-india-repair-actions", title: "Start an Apple India repair or check its status" },
    links: [
      { source: "Apple My Support", label: "Check your existing Apple repair in My Support", hint: "Sign in with the Apple Account you used to start the repair and check Recent Activity." },
      { source: "Find an Apple Case or Repair ID", label: "Find your Apple Case ID or Repair ID", hint: "Check Recent Activity in My Support or look for the Repair ID in your confirmation email." },
      { source: "Apple India service and repair", label: "Explore Apple India service and repair options", hint: "Choose the affected device to see the service options available for your product and location." }
    ]
  },
  "in:paytm": {
    heading: { id: "paytm-refund-actions", title: "Check a pending Paytm refund or follow up on a payment" },
    links: [
      { source: "Paytm Support", label: "Get help with the affected Paytm transaction", hint: "Open the transaction or order in Paytm and check whether a refund was requested or issued. Use the support option on that record with the transaction reference." },
      { source: "Paytm failed or pending UPI payment help", label: "Check a failed or pending Paytm UPI payment", hint: "If the payment failed after a debit, check transaction history and your bank statement for a reversal. Use the transaction’s Help option if the debit is unresolved." },
      { source: "Paytm grievance policy", label: "Follow up on an unresolved Paytm ticket", hint: "Use the route for your service in Paytm’s policy and include the original ticket reference." }
    ]
  },
  "in:jio": {
    heading: { id: "jio-complaint-actions", title: "Track a Jio complaint or report a service issue" },
    links: [
      { source: "Jio complaint status instructions", label: "Check your Jio complaint status in MyJio", hint: "Open JioCare in MyJio, then select Track Service Request. Keep the original service request or complaint number for follow-up." },
      { source: "JioFiber internet complaint help", label: "Raise a JioFiber internet complaint", hint: "Select your home service in MyJio and run diagnostics in JioCare. If the issue persists, follow the service request option when it appears." },
      { source: "Contact JioCare", label: "Find official JioCare contact options", hint: "Choose mobile or JioHome so you reach support for the affected service." }
    ]
  },
  "in:airtel": {
    heading: { id: "airtel-broadband-actions", title: "Raise an Airtel broadband complaint or track an existing request" },
    links: [
      { source: "Airtel Contact Us", label: "Report an Airtel broadband issue", hint: "Open the Broadband section or use Help and Support in the Airtel app. Have your service ID and the outage start time or billing details ready." },
      { source: "Airtel request status", label: "Track an existing Airtel service request", hint: "Select the service type and enter the reference number and the mobile, landline or DSL number Airtel asks for." }
    ]
  },
  "in:india-post": {
    heading: { id: "india-post-tracking-actions", title: "Check India Post tracking or follow up on a delivery complaint" },
    links: [
      { source: "India Post tracking and customer services", label: "Find India Post Track and Trace", hint: "Open Track and Trace your Articles and use the consignment number shown on the booking receipt or dispatch notice. Keep the latest scan and date for follow-up." },
      { source: "Complaint guidelines", label: "Register or follow up on an India Post complaint", hint: "Use the official route in the complaint guidelines for a delayed or missing article. Save the acknowledgement number to check an existing complaint." }
    ]
  },
  "in:flipkart": {
    heading: { id: "flipkart-refund-actions", title: "Check a Flipkart refund or follow up on a return" },
    links: [
      { source: "Flipkart Help Centre", label: "Open Help Centre for the affected Flipkart order", hint: "Sign in, select the purchase and check its return or refund status. If you need help, open Help on that order and include its latest update." },
      { source: "Flipkart refund tracking guide", label: "Read Flipkart’s official refund tracking guide", hint: "Use My Orders for the status of your specific refund. Keep the return pickup confirmation or refund reference if one is shown." }
    ]
  },
  "in:amazon": {
    heading: { id: "amazon-india-return-actions", title: "Review an Amazon India return or refund in Your Orders" },
    links: [
      { source: "Amazon India Your Orders", label: "Open Amazon India Your Orders", hint: "Sign in with the account used for the purchase and select the affected item. For a rejected return, check the reason and options shown. For a missing refund, check whether it was issued and which payment method is listed." }
    ]
  },
  "in:meesho": {
    heading: { id: "meesho-return-actions", title: "Get help with a rejected Meesho return" },
    links: [
      { source: "Meesho official support guidance", label: "Find the order-specific Help Centre in the Meesho app", hint: "Open Account, select Help Centre and choose the affected order. Include the order ID, the reason shown for the rejection and any pickup confirmation when asking for a review." },
      { source: "Meesho legal and policies", label: "Find Meesho’s published return and refund policy", hint: "Choose Returns, Refunds and Replacement Policy and compare it with the return options shown for your item." }
    ]
  },
  "in:sbi": {
    heading: { id: "sbi-complaint-actions", title: "Raise an SBI complaint or check its status" },
    links: [
      { source: "SBI Request and Complaint Portal with Contact Us", label: "Register an SBI transaction complaint", hint: "Use SBI’s official portal for a new complaint. Have the transaction reference, date and amount ready, then save your complaint number." },
      { source: "SBI Contact Centre", label: "Check an existing SBI complaint", hint: "Use the complaint number from your acknowledgement when contacting SBI for a status update." }
    ]
  },
  "in:phonepe": {
    heading: { id: "phonepe-payment-actions", title: "Get help with a failed or pending PhonePe payment" },
    links: [
      { source: "PhonePe Contact Us", label: "Get PhonePe help for a payment or refund", hint: "In the app, open History, select the payment and choose Contact PhonePe Support. If you cannot use the app, open the official contact options." },
      { source: "PhonePe grievance policy", label: "Follow up on an unresolved PhonePe ticket", hint: "Keep the original ticket ID and transaction reference. Use the next step that applies to your case in PhonePe’s grievance policy." }
    ]
  },
  "in:google-pay": {
    heading: { id: "google-pay-payment-actions", title: "Check a Google Pay transaction or raise a dispute" },
    links: [
      { source: "Check your Google Pay transaction status", label: "Check the status of a Google Pay payment", hint: "Open the payment in transaction history. If it failed after a debit, match the amount and UPI transaction ID against your bank statement to check for a reversal." },
      { source: "Raise a dispute in Google Pay", label: "Report an unresolved Google Pay transaction", hint: "Select the affected payment and use Having issues? when it appears. Save the support ticket and UPI transaction ID." },
      { source: "Contact Google Pay India", label: "Contact Google Pay India support", hint: "Use the official support options if you cannot raise the issue from the payment screen." }
    ]
  }
};
async function Company({ locale, countryCode, slug }: { locale: Locale; countryCode: string; slug: string }) {
  const d = getDictionary(locale);
  const allCompanies = await getPublishedCompanies();
  const company = allCompanies.find((item) => item.country === countryCode && item.slug === slug);
  const country = getCountry(countryCode);
  if (!company || !country) notFound();

  const countryName = d.countries[countryCode] || country.name;
  const cat = d.categories[company.category] || globalCategories.find((item) => item.slug === company.category);
  const path = `/${countryCode}/companies/${slug}`;
  const pageTitle = companyPageTitle(locale, company.name, countryName);
  const pageSummary = localizedCompanySummary(locale, company.name, countryName, company.summary);
  const labels = companySectionLabels[locale];
  const isEnglishLgIndia = locale === "en" && countryCode === "in" && slug === "lg-india";
  const isEnglishIrctc = locale === "en" && countryCode === "in" && slug === "irctc";
  const isEnglishLenovoUs = locale === "en" && countryCode === "us" && slug === "lenovo" && company.verificationStatus === "Verified";
  const isEnglishDellUs = locale === "en" && countryCode === "us" && slug === "dell" && company.verificationStatus === "Verified";
  const isEnglishDellIndia = locale === "en" && countryCode === "in" && slug === "dell" && company.verificationStatus === "Verified";
  const isEnglishSamsungIndia = locale === "en" && countryCode === "in" && slug === "samsung" && company.verificationStatus === "Verified";
  const isEnglishUpsUs = locale === "en" && countryCode === "us" && slug === "ups" && company.verificationStatus === "Verified";
  const isEnglishRoyalMail = locale === "en" && countryCode === "gb" && slug === "royal-mail" && company.verificationStatus === "Verified";
  const isEnglishHpIndia = locale === "en" && countryCode === "in" && slug === "hp" && company.verificationStatus === "Verified";
  const isEnglishAdobeUs = locale === "en" && countryCode === "us" && slug === "adobe" && company.verificationStatus === "Verified";
  const isEnglishSamsungUs = locale === "en" && countryCode === "us" && slug === "samsung" && company.verificationStatus === "Verified";
  const isEnglishAmazonUk = locale === "en" && countryCode === "gb" && slug === "amazon" && company.verificationStatus === "Verified";
  const isEnglishDhlUs = locale === "en" && countryCode === "us" && slug === "dhl-express" && company.verificationStatus === "Verified";
  const supportActions = locale === "en" && company.verificationStatus === "Verified" ? companySupportActions[`${countryCode}:${slug}`] : undefined;
  const quickLinkItems = supportActions?.links ?? (isEnglishDhlUs ? [
    { source: "Contact DHL Express US", label: "Contact DHL Express US about a shipment", hint: "Find the official phone and WhatsApp options. Keep your waybill number and latest tracking update handy for a delivery issue." },
    { source: "DHL US division contact finder", label: "Find the DHL team handling your parcel", hint: "If you are unsure which DHL service is handling the shipment, enter the tracking number in DHL’s contact finder." }
  ] : isEnglishAmazonUk ? [
    { source: "Amazon UK Your Orders", label: "Get help with an Amazon UK order", hint: "Sign in to the account you used to buy the item. Select the order to track delivery, start an eligible return or get help with a Marketplace purchase." },
    { source: "Amazon UK support options", label: "Find Amazon UK customer service options", hint: "Use Amazon’s help page for account issues or to find the available contact options when order self-service does not resolve the problem." }
  ] : isEnglishSamsungUs ? [
    { source: "Samsung repair service", label: "Request or track a Samsung repair", hint: "For a new repair, have the model and serial number or IMEI ready. Samsung shows available options, including mail-in when eligible. For an existing case, choose Check Repair Status and keep your service request number handy." }
  ] : isEnglishAdobeUs ? [
    { source: "Adobe Acrobat Desktop Help", label: "Get help with Adobe Acrobat or Reader", hint: "Find Adobe’s desktop instructions for installing or updating Acrobat and Reader, or troubleshooting PDF tasks." },
    { source: "Contact Adobe Support", label: "Contact Adobe about an Acrobat plan or charge", hint: "Sign in with the Adobe account that owns the plan to find the available support options." }
  ] : isEnglishHpIndia ? [
    { source: "HP India warranty check", label: "Check your HP warranty", hint: "Enter your HP laptop or printer serial number and choose the country or region where you bought it." },
    { source: "HP India repair and repair status", label: "Check an existing HP repair or start a new one", hint: "For an existing repair, have your service order number ready. HP then asks for your email address or product serial number." },
    { source: "Dispute an HP warranty status", label: "Get help with an incorrect HP warranty status", hint: "Keep your purchase receipt handy and follow HP’s instructions for products in India." }
  ] : isEnglishRoyalMail ? [
    { source: "Royal Mail tracking", label: "Check your delivery on Royal Mail", hint: "Enter your tracking reference and open the latest delivery update." }
  ] : isEnglishUpsUs ? [
    { source: "File a UPS claim", label: "Open UPS Claims and select View Existing Claim", hint: "If you shipped the package, sign in to check progress and look for any requests for documents or photos." }
  ] : isEnglishSamsungIndia ? [
    { source: "Samsung India Track My Repair", label: "Track your Samsung repair", hint: "Enter the Service Request Number and the phone number or email linked to your repair. Look for the reference in the confirmation SMS or on the repair receipt." },
    { source: "Samsung India Support", label: "Get help with a missing reference or stalled repair", hint: "If you have a reference, first check that the phone or email matches the repair confirmation. If the tracker still shows no result or the repair has stalled, contact Samsung with the latest update and service receipt." },
    { source: "Find a Samsung service centre", label: "Find an authorised Samsung service centre", hint: "Use the official finder if you need to arrange service for your device." }
  ] : isEnglishDellUs ? [
    { source: "Dell US warranty check", label: "Check your Dell warranty coverage", hint: "Enter the Service Tag from your device to see its coverage and expiration." },
    { source: "Dell US service request status", label: "Track an existing Dell repair", hint: "Look up your case with the service request number, Service Tag, or dispatch number." },
    { source: "Dell US contact options", label: "Contact Dell about a device or order", hint: "Choose technical support for a device issue or order support for a purchase made directly from Dell." }
  ] : isEnglishDellIndia ? [
    { source: "Dell India warranty check", label: "Check Dell warranty with your Service Tag", hint: "Keep the device’s Service Tag ready to see coverage and the expiry date." },
    { source: "Create an in-warranty support request", label: "Start an eligible Dell repair request", hint: "Identify the device and have the symptom and any diagnostic error code ready." },
    { source: "Dell India service request status", label: "Track your Dell service request or repair", hint: "Use your existing service-request number, Service Tag, or dispatch number." }
  ] : isEnglishLenovoUs ? [
    { source: "Lenovo Contact Us", label: "Get Lenovo technical support for your device", hint: "Enter your serial number or select your product to see the support options for your device." },
    { source: "Lenovo warranty lookup", label: "Check Lenovo warranty coverage", hint: "Use your device serial number to look up its warranty details." },
    { source: "Lenovo repair status", label: "Track an existing Lenovo repair", hint: "Have your repair ticket, serial number, or IMEI ready." },
    { source: "Lenovo US order support", label: "Get help with a Lenovo.com order", hint: "Use this route for a Lenovo.com purchase. Keep your order number handy." }
  ] : isEnglishLgIndia ? [
    { source: "LG India warranty terms", label: "Check warranty terms on LG India", hint: "Have your model, serial number and purchase invoice ready." },
    { source: "LG repair request and status", label: "Book an LG repair or check your service request status", hint: "For a new repair, choose the product and describe the fault. For an existing request, have your service reference ready." },
    { source: "LG India Contact Us", label: "Contact LG about a delayed repair or missing reference", hint: "Have your model, purchase invoice, and any repair confirmation or latest update ready so LG can identify the case." }
  ] : isEnglishIrctc ? [
    { source: "IRCTC eQuery submit and track", label: "Submit a ticket query or track an existing query", hint: "For a new query, keep your PNR and transaction ID handy. If you already submitted one, choose Check E-query Status and verify using your registered email address or mobile number." },
    { source: "IRCTC refund and cancellation rules", label: "Check cancellation, refund and TDR rules", hint: "If a refund is pending, first check the booking, cancellation or TDR status in your signed-in IRCTC account." },
    { source: "IRCTC Contact Us", label: "Get help if you cannot cancel a ticket or file TDR", hint: "Follow the current IRCTC instructions for problems completing either action online." }
  ] : []);
  const quickLinks = quickLinkItems.flatMap(({ source, label, hint }) => {
    const officialSource = company.sourceLinks.find((item) => item.label === source);
    return officialSource ? [{ url: officialSource.url, label, hint }] : [];
  });
  const quickLinksHeading = supportActions?.heading ?? (isEnglishDhlUs
    ? { id: "dhl-express-us-contact", title: "How to contact DHL Express in the US" }
    : isEnglishAmazonUk
    ? { id: "amazon-uk-order-help", title: "How to get help from Amazon UK" }
    : isEnglishSamsungUs
    ? { id: "samsung-us-repair", title: "Samsung US repair requests and status" }
    : isEnglishAdobeUs
    ? { id: "adobe-acrobat-support", title: "Adobe Acrobat support" }
    : isEnglishHpIndia
    ? { id: "hp-india-warranty-check", title: "Check your HP warranty or repair status in India" }
    : isEnglishRoyalMail
    ? { id: "royal-mail-missing-parcel", title: "What to do if your Royal Mail parcel is missing" }
    : isEnglishUpsUs
    ? { id: "ups-claim-status", title: "How to check your UPS claim status" }
    : isEnglishSamsungIndia
    ? { id: "samsung-india-quick-support", title: "Check your Samsung repair status" }
    : isEnglishDellUs
    ? { id: "dell-us-quick-support", title: "Check your Dell warranty or track a repair" }
    : isEnglishDellIndia
    ? { id: "dell-india-quick-support", title: "Check your Dell warranty or track a repair" }
    : isEnglishLenovoUs
    ? { id: "lenovo-us-quick-support", title: "Choose the right Lenovo support option" }
    : isEnglishIrctc
    ? { id: "irctc-quick-support", title: "Submit a ticket query or check IRCTC eQuery status" }
    : { id: "lg-quick-support", title: "Official LG India warranty and repair links" });
  const hasPostalDeliveryHelp = locale === "en" && ["us:usps", "ca:canada-post", "au:australia-post", "in:india-post"].includes(`${countryCode}:${slug}`);
  const relatedGuideSlugs = [
    ...(locale === "en" && countryCode === "in" && company.category === "e-commerce" && ["amazon", "flipkart", "meesho"].includes(slug) ? ["how-to-request-a-refund"] : []),
    ...(company.refundCancellation ? ["refund-not-received"] : []),
    ...(company.deliveryTracking || hasPostalDeliveryHelp ? ["package-delivered-not-received", "tracking-number-not-working"] : []),
    ...(company.billingPayment ? ["payment-failed-money-deducted"] : []),
    ...(company.warranty || company.replacement ? ["request-warranty-replacement"] : []),
    "customer-support-not-responding"
  ].filter((guideSlug, index, list) => list.indexOf(guideSlug) === index).slice(0, 5);
  const genericFaq: [string, string][] = [
    [t(d.company.faqContact, { company: company.name }), t(d.company.faqContactAnswer, { date: company.verifiedAt })],
    [t(d.company.faqComplaint, { company: company.name }), d.company.faqComplaintAnswer],
    [t(d.company.faqRefund, { company: company.name }), t(d.company.faqRefundAnswer, { company: company.name })]
  ];
  const faq: [string, string][] = locale === "en" && company.faqs?.length
    ? company.faqs.map((item) => [item.question, item.answer])
    : genericFaq;
  const relatedCompanies = allCompanies
    .filter((item) => (item.slug !== company.slug || item.country !== company.country) && (item.category === company.category || item.country === company.country))
    .slice(0, 5);
  const articleLd = {
    "@context": "https://schema.org",
    "@type": "Article",
    headline: pageTitle,
    description: pageSummary,
    dateModified: company.verifiedAt,
    inLanguage: d.htmlLang,
    mainEntityOfPage: `${siteConfig.url}${localePath(locale, path)}`
  };
  const faqLd = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: faq.map(([question, answer]) => ({
      "@type": "Question",
      name: question,
      acceptedAnswer: { "@type": "Answer", text: answer }
    }))
  };

  return <>
    <Hero
      locale={locale}
      currentPath={path}
      crumbs={[{ label: countryName, href: localePath(locale, `/${countryCode}`) }, { label: cat?.name || company.category, href: localePath(locale, `/${countryCode}/categories/${company.category}`) }, { label: company.name }]}
      eyebrow={`${company.verificationStatus} · ${d.company.lastVerified} ${company.verifiedAt}`}
      title={pageTitle}
      text={isEnglishLgIndia ? "To check warranty coverage, start with your product model, serial number and purchase invoice. Already booked a repair? Have your LG service-request reference ready." : pageSummary}
    >
      {quickLinks.length > 0 && (
        <section aria-labelledby={quickLinksHeading.id}>
          <h2 id={quickLinksHeading.id}>{quickLinksHeading.title}</h2>
          {isEnglishRoyalMail && <p>If tracking says delivered, check the delivery details for a Safeplace, neighbour or signature where available. If an online order is still missing, send the retailer your order number and the latest tracking update. If you sent the item yourself, keep your proof of posting for Royal Mail.</p>}
          {isEnglishUpsUs && <p>Already filed a claim? Keep the claim reference from your confirmation and the shipment tracking number handy. If you received the package or were expecting it, ask the retailer or sender who shipped it for an update on the existing claim.</p>}
          {quickLinks.map(({ url, label, hint }) => (
            <TrackedLink className="official-link" href={url} eventName="official_support_click" params={{ country: countryCode, company: slug, locale, link_label: label }} key={url}>
              <span>{label}<small>{new URL(url).hostname} · {hint}</small></span>
              <ExternalLink aria-hidden="true" />
            </TrackedLink>
          ))}
        </section>
      )}
    </Hero>
    <section className="section"><div className="shell">
      <div className="content-layout">
        <article className="content-card">
          <div className="company-mark"><CompanyLogo name={company.name} logoText={company.logoText} officialWebsite={company.officialWebsite} /><div><h2>{company.name}</h2><p>{countryName} · {cat?.name || company.category}</p></div></div>
          <h2>{d.company.officialInfo}</h2>
          <Info label={d.company.officialWebsite} value={new URL(company.officialWebsite).hostname} />
          <Info label="Official help center" value={new URL(company.helpCenter || company.supportWebsite).hostname} />
          {company.phone ? <Info label={d.company.phone} value={company.phone} /> : <Info label={d.company.phone} value="Phone support information has not been verified." muted />}
          {company.tollFree && <Info label="Toll-free number" value={company.tollFree} />}
          {company.technicalSupportPhone && <Info label="Technical support number" value={company.technicalSupportPhone} />}
          {company.salesSupportPhone && <Info label="Sales support number" value={company.salesSupportPhone} />}
          {company.whatsapp && <Info label="WhatsApp support" value={company.whatsapp} />}
          {company.email && <Info label={d.company.email} value={company.email} />}
          {company.supportHours && <Info label="Support hours" value={company.supportHours} />}
          {company.regions && <Info label="Country or region availability" value={company.regions.join(", ")} />}
          <TrackedLink className="official-link" href={company.supportWebsite} eventName="official_support_click" params={{ country: countryCode, company: slug, locale }}><span>{d.company.openOfficial}<small>{new URL(company.supportWebsite).hostname}</small></span><ExternalLink /></TrackedLink>
          {company.liveChat && <TrackedLink className="official-link" href={company.liveChat} eventName="official_support_click" params={{ country: countryCode, company: slug, locale }}><span>Open official live chat</span><ExternalLink /></TrackedLink>}
          <div className="warning-box"><ShieldCheck /><span><b>{d.company.securityTitle}:</b> {d.company.securityText}</span></div>
          {locale === "en" && <section><h2>Before contacting {company.name}</h2><p>Prepare only the information needed to identify and investigate the case. Use the official route above and remove unnecessary personal information.</p><ul>{companyPreparationItems(company.category).map((item) => <li key={item}>{item}</li>)}</ul></section>}
          <h2>{labels.common}</h2>
          <div className="issue-list">{company.commonIssues.map((issue) => <span key={issue}>{issue}</span>)}</div>
          {company.refundCancellation && <section id="refund-cancellation"><h2>{labels.refund}</h2><p>{company.refundCancellation}</p></section>}
          {company.replacement && <section id="replacement"><h2>{labels.replacement}</h2><p>{company.replacement}</p></section>}
          {company.deliveryTracking && <section id="delivery-tracking"><h2>{labels.delivery}</h2><p>{company.deliveryTracking}</p></section>}
          {company.billingPayment && <section id="billing-payment"><h2>{labels.billing}</h2><p>{company.billingPayment}</p></section>}
          {company.warranty && <section id="warranty-repair"><h2>{labels.warranty}</h2><p>{company.warranty}</p></section>}
          {locale === "en" && company.country === "in" && company.slug === "lg-india" && <><section id="lg-warranty-check"><h2>How to check an LG warranty and repair status in India</h2><p>Start with the product label and purchase record. Note the exact model and serial number, then compare the product with LG India&apos;s current warranty terms. Use the official repair-request route for a new fault and save the confirmation reference.</p><ul><li><b>Warranty check:</b> keep the invoice, model and serial number together; the serial number alone does not establish eligibility.</li><li><b>Repair booking:</b> describe the fault clearly and record the service-request reference after submitting it.</li><li><b>Repair status:</b> use the existing reference through LG India&apos;s official repair-request or Contact Us route.</li><li><b>Delayed or rejected claim:</b> ask for the reason, applicable warranty term and next action in writing before escalating.</li></ul></section><section id="lg-product-support"><h2>LG TV, washing machine, refrigerator and AC support</h2><p>Use the exact product category, model and serial number when requesting LG support in India. The applicable warranty terms and troubleshooting or repair route can differ by product, so check the official terms for the specific device rather than relying on a general warranty assumption.</p><ul><li><b>LG TV warranty:</b> note the model, serial number, purchase invoice and the visible or audio fault.</li><li><b>LG washing machine support:</b> record the displayed error code, installation details and a concise description of when the fault occurs.</li><li><b>LG refrigerator repair:</b> note the model, serial number, symptoms and any existing technician or service-request reference.</li><li><b>LG AC service request:</b> keep the product details, invoice, installation information and prior service history available.</li></ul><p>Submit a repair request through LG India&apos;s official support route and keep the confirmation reference to check the appliance repair status or raise a warranty complaint if the case remains unresolved.</p></section></>}
          <section id="complaint-escalation"><h2>{d.company.complaintTitle}</h2>
          <ol>{company.complaintSteps.map((step) => <li key={step}>{step}</li>)}</ol>
          <h2>{d.company.escalationTitle}</h2>
          <p>{company.escalation}</p>
          {locale === "en" && company.country === "us" && company.slug === "amazon" && <p>If the order-linked support route does not resolve the problem, review <Link href={localePath(locale, "/guides/how-to-escalate-customer-complaint")}>how to escalate a customer complaint</Link> and use the <Link href={localePath(locale, "/guides/how-to-write-professional-complaint-email")}>complaint email guide</Link> to organise the case history and requested outcome.</p>}
          {locale === "en" && company.country === "in" && company.slug === "lg-india" && <p>Before requesting a warranty replacement, review the <Link href={localePath(locale, "/guides/request-warranty-replacement")}>warranty repair and replacement guide</Link> for the documents and evidence to prepare. If an existing service request stalls, use the <Link href={localePath(locale, "/guides/customer-support-not-responding")}>customer-support follow-up guide</Link> without opening duplicate requests unless LG instructs you to do so.</p>}
          </section>
          <h2>{d.company.sourcesTitle}</h2>
          {company.sourceLinks.map((source) => <TrackedLink className="official-link" href={source.url} eventName="official_support_click" params={{ country: countryCode, company: slug, locale }} key={source.url}><span>{source.label}<small>{new URL(source.url).hostname}<span className="source-meta">Verified {company.verifiedAt}</span></small></span><ExternalLink /></TrackedLink>)}
          <section className="faq-wrap"><h2>{company.name} {d.company.faqTitle}</h2><Faqs items={faq} /></section>
          {locale === "en" && <ReportForm pageUrl={localePath(locale, `/${countryCode}/companies/${slug}`)} />}
          {locale === "en" && <AdSlot slot={process.env.NEXT_PUBLIC_ADSENSE_SLOT_IN_ARTICLE} />}
        </article>
        <aside>
          <div className="sidebar-card"><h3>{d.company.verificationTitle}</h3><p><b>{company.verificationStatus}</b><br />Last verified: {company.verifiedAt}</p><p>{d.company.verificationText}</p></div>
          <div className="sidebar-card"><h3>{labels.countryDirectory}</h3><Link href={localePath(locale, `/${countryCode}`)}>{countryName}</Link><h3>{labels.categoryDirectory}</h3><Link href={localePath(locale, `/${countryCode}/categories/${company.category}`)}>{cat?.name || company.category}</Link></div>
          <div className="sidebar-card"><h3>{d.company.relatedGuides}</h3>{relatedGuideSlugs.map((guideSlug) => { const guide = d.guides.items[guideSlug]; return guide ? <Link key={guideSlug} href={localePath(locale, `/guides/${guideSlug}`)}>{guide.title}</Link> : null; })}</div>
          {relatedCompanies.length > 0 && <div className="sidebar-card"><h3>{labels.relatedCompanies}</h3>{relatedCompanies.map((item) => <Link key={`${item.country}-${item.slug}`} href={localePath(locale, `/${item.country}/companies/${item.slug}`)}>{item.name}</Link>)}</div>}
        </aside>
      </div>
      <CompanyReviews companySlug={company.slug} companyName={company.name} companyCountryCode={countryCode} locale={locale} />
    </div></section>
    <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(articleLd) }} />
    <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(faqLd) }} />
  </>;
}

function Generator({ locale }: { locale: Locale }) {
  const d = getDictionary(locale);
  const useCases = ({
    en: { title: "Messages this complaint tool can help you draft", items: ["Refund request email for an eligible or pending refund", "Complaint follow-up email for an unanswered support case", "Warranty claim letter for repair or replacement", "Billing dispute letter for an incorrect or duplicate charge"] },
    ta: { title: "இந்த புகார் கருவி உருவாக்க உதவும் செய்திகள்", items: ["தகுதியான அல்லது நிலுவையில் உள்ள பணத்திருப்பிக்கான கோரிக்கை மின்னஞ்சல்", "பதில் வராத ஆதரவு வழக்கிற்கான தொடர்ச்சி மின்னஞ்சல்", "பழுது நீக்கம் அல்லது மாற்றீட்டிற்கான உத்தரவாதக் கோரிக்கை கடிதம்", "தவறான அல்லது இருமுறை வசூலிக்கப்பட்ட தொகைக்கான பில்லிங் தகராறு கடிதம்"] },
    hi: { title: "इस शिकायत टूल से तैयार किए जा सकने वाले संदेश", items: ["योग्य या लंबित रिफंड के लिए अनुरोध ईमेल", "अनुत्तरित सहायता मामले के लिए फॉलो-अप ईमेल", "मरम्मत या बदलने के लिए वारंटी दावा पत्र", "गलत या दोहरे शुल्क के लिए बिलिंग विवाद पत्र"] },
    fr: { title: "Messages que cet outil de réclamation peut vous aider à rédiger", items: ["E-mail de demande pour un remboursement admissible ou en attente", "E-mail de relance pour un dossier d’assistance sans réponse", "Lettre de garantie pour une réparation ou un remplacement", "Lettre de contestation d’une facturation incorrecte ou en double"] }
  } as const)[locale];
  const generatorFaqs = ({
    en: [["Does ResolveNexa send my complaint?", "No. The tool creates an editable draft in your browser. Review it, remove sensitive information and send it through the correct official company channel yourself."], ["Is the information I type stored as a complaint?", "The current generator builds the letter in your browser and does not submit the letter body to ResolveNexa. An analytics event may record that the tool was used when optional analytics consent is available."], ["Does the template guarantee a refund or response?", "No. The company controls its complaint process and decision. Check its official policy and include only accurate facts and evidence."]] as [string, string][],
    ta: [["ResolveNexa என் புகாரை அனுப்புமா?", "இல்லை. இந்த கருவி உங்கள் உலாவியில் திருத்தக்கூடிய வரைவை உருவாக்குகிறது. அதை சரிபார்த்து அதிகாரப்பூர்வ நிறுவன வழியாக நீங்களே அனுப்ப வேண்டும்."], ["நான் உள்ளிடும் தகவல் புகாராக சேமிக்கப்படுமா?", "தற்போதைய கருவி கடிதத்தை உங்கள் உலாவியில் உருவாக்குகிறது; கடிதத்தின் உள்ளடக்கத்தை ResolveNexa-க்கு சமர்ப்பிக்காது."], ["இந்த வார்ப்புரு பணத்திருப்பி கிடைப்பதை உறுதி செய்கிறதா?", "இல்லை. நிறுவனமே தனது நடைமுறை மற்றும் முடிவை நிர்ணயிக்கிறது. அதிகாரப்பூர்வ கொள்கையை சரிபார்க்கவும்."]] as [string, string][],
    hi: [["क्या ResolveNexa मेरी शिकायत भेजता है?", "नहीं। यह टूल आपके ब्राउज़र में संपादन योग्य ड्राफ्ट बनाता है। जाँच करके उसे सही आधिकारिक कंपनी माध्यम से स्वयं भेजें।"], ["क्या मेरी लिखी जानकारी शिकायत के रूप में जमा होती है?", "मौजूदा टूल पत्र को आपके ब्राउज़र में बनाता है और पत्र का मूल पाठ ResolveNexa को जमा नहीं करता।"], ["क्या टेम्पलेट रिफंड या जवाब की गारंटी देता है?", "नहीं। कंपनी अपनी प्रक्रिया और निर्णय नियंत्रित करती है। आधिकारिक नीति देखें और केवल सही तथ्य लिखें।"]] as [string, string][],
    fr: [["ResolveNexa envoie-t-il ma réclamation ?", "Non. L’outil crée un brouillon modifiable dans votre navigateur. Vérifiez-le puis envoyez-le vous-même par le canal officiel approprié."], ["Le texte saisi est-il enregistré comme réclamation ?", "L’outil actuel génère la lettre dans votre navigateur et n’envoie pas le contenu de la lettre à ResolveNexa."], ["Le modèle garantit-il un remboursement ou une réponse ?", "Non. L’entreprise contrôle sa procédure et sa décision. Consultez sa politique officielle et utilisez uniquement des faits exacts."]] as [string, string][]
  } as const)[locale];
  const guideLinks = ["how-to-file-a-customer-complaint", "how-to-write-professional-complaint-email", "how-to-escalate-customer-complaint"];
  return <><Hero locale={locale} currentPath="/tools/complaint-letter" crumbs={[{ label: d.generator.h1 }]} eyebrow={d.generator.eyebrow} title={d.generator.h1} text={d.generator.intro} /><section className="section"><div className="shell"><LocalizedTemplateGenerator locale={locale} /></div></section><section className="section soft"><div className="shell prose-page"><h2>{d.generator.howTitle}</h2><p>{d.generator.howText}</p><h2>{d.generator.whenTitle}</h2><p>{d.generator.whenText}</p><h2>{useCases.title}</h2><ul>{useCases.items.map((item) => <li key={item}>{item}</li>)}</ul><h2>{d.generator.includeTitle}</h2><ul>{d.generator.includeItems.map((item) => <li key={item}>{item}</li>)}</ul><h2>{d.guides.related}</h2><ul>{guideLinks.map((slug) => <li key={slug}><Link href={localePath(locale, `/guides/${slug}`)}>{d.guides.items[slug]?.title}</Link></li>)}</ul><section className="faq-wrap"><h2>{d.generator.h1} — FAQ</h2><Faqs items={generatorFaqs} /></section></div></section></>;
}
function Guides({ locale }: { locale: Locale }) {
  const d = getDictionary(locale);
  return <><Hero locale={locale} currentPath="/guides" crumbs={[{ label: d.guides.title }]} eyebrow={d.nav.guides} title={d.guides.title} text={d.guides.intro} />
    {locale === "en" ? guideIntentClusters.map((cluster) => <section className="section" key={cluster.title}><div className="shell"><SectionHead eyebrow="Support guides" title={cluster.title} text="Choose the guide that matches the stage of your problem so the steps and evidence remain relevant." /><GuideCards locale={locale} slugs={[...cluster.slugs]} /></div></section>) : <section className="section"><div className="shell"><GuideCards locale={locale} /></div></section>}
  </>;
}
function Guide({ locale, slug }: { locale: Locale; slug: string }) {
  const d = getDictionary(locale); const guide = d.guides.items[slug]; const original = guides.find((item) => item.slug === slug); if (!guide || !original) notFound();
  const enhancements = locale === "en" ? guideEnhancements[slug] || [] : [];
  const showEscalationSummary = locale === "en" && slug === "how-to-escalate-customer-complaint" && Boolean(original.templates?.length);
  const showTemplateFirst = locale === "en" && slug === "how-to-write-professional-complaint-email" && Boolean(original.templates?.length);
  const firstTemplateId = showTemplateFirst ? "complaint-email-template" : showEscalationSummary ? "complaint-escalation-template" : undefined;
  const templates = locale === "en" && original.templates?.map((template, index) => (
    <section key={template.heading} id={index === 0 ? firstTemplateId : undefined} style={showTemplateFirst && index === 0 ? { scrollMarginTop: "6rem" } : undefined}>
      <h2>{template.heading}</h2>
      {showTemplateFirst && index === 0 && <p>Copy the text below, replace the bracketed details and remove any lines that do not apply. Send it through the company’s official support channel.</p>}
      <div className="warning-box guide-example"><FileText aria-hidden="true" /><span>{template.body}</span></div>
    </section>
  ));
  const relatedGuides = guides.filter((item) => item.slug !== slug && (item.category === original.category || item.keywords.some((keyword) => original.keywords.includes(keyword)))).slice(0, 3);
  const companyCategories = original.category === "delivery" ? ["courier-delivery", "e-commerce"] : original.category === "refund" || original.category === "cancellation" ? ["e-commerce", "travel"] : original.category === "billing" ? ["banking", "telecom"] : original.category === "warranty" ? ["electronics", "home-appliances"] : [];
  const relatedCompanies = globalCompanies.filter((company) => !companyCategories.length || companyCategories.includes(company.category)).slice(0, 4);
  const relatedLabels = ({ en: { guides: "Related support guides", companies: "Related verified company pages", note: "Choose the correct country page before using contact information.", directory: "Official support directories", example: "Example wording" }, ta: { guides: "தொடர்புடைய ஆதரவு வழிகாட்டிகள்", companies: "தொடர்புடைய சரிபார்க்கப்பட்ட நிறுவனப் பக்கங்கள்", note: "தொடர்பு தகவலைப் பயன்படுத்தும் முன் சரியான நாட்டுப் பக்கத்தைத் தேர்ந்தெடுக்கவும்.", directory: "அதிகாரப்பூர்வ ஆதரவு அடைவுகள்", example: "எடுத்துக்காட்டு வாசகம்" }, hi: { guides: "संबंधित सहायता मार्गदर्शिकाएँ", companies: "संबंधित सत्यापित कंपनी पेज", note: "संपर्क जानकारी उपयोग करने से पहले सही देश पेज चुनें।", directory: "आधिकारिक सहायता निर्देशिकाएँ", example: "उदाहरण शब्दावली" }, fr: { guides: "Guides d’assistance associés", companies: "Pages d’entreprises vérifiées associées", note: "Choisissez le bon pays avant d’utiliser les coordonnées.", directory: "Répertoires d’assistance officiels", example: "Formulation d’exemple" } } as const)[locale];
  const localizedFaq: [string, string][] = [[d.company.complaintTitle, d.company.complaintSteps.join(" ")], [d.company.escalationTitle, d.company.escalationText]];
  const faq = locale === "en" ? original.faqs : localizedFaq;
  const postalSupportLinks = [
    { label: "United States — USPS tracking and Missing Mail help", href: "/us/companies/usps#usps-missing-mail-actions" },
    { label: "Canada — Canada Post tracking and missing-package help", href: "/ca/companies/canada-post#canada-post-missing-parcel-actions" },
    { label: "Australia — Australia Post tracking and parcel enquiries", href: "/au/companies/australia-post#australia-post-parcel-actions" },
    { label: "India — India Post tracking and complaint help", href: "/in/companies/india-post#india-post-tracking-actions" }
  ];
  const contextualLinks = locale !== "en" ? [] : slug === "refund-not-received" ? [
    { label: "How to request a refund", href: "/guides/how-to-request-a-refund" },
    { label: "Write a professional complaint email", href: "/guides/how-to-write-professional-complaint-email" },
    { label: "Amazon US refund and order support", href: "/us/companies/amazon" },
    { label: "India banking complaint help", href: "/in/categories/banking" }
  ] : slug === "payment-failed-money-deducted" ? [
    { label: "PhonePe failed payment and ticket help", href: "/in/companies/phonepe#phonepe-payment-actions" },
    { label: "Google Pay India transaction and dispute help", href: "/in/companies/google-pay#google-pay-payment-actions" },
    { label: "Paytm failed payment and refund help", href: "/in/companies/paytm#paytm-refund-actions" },
    { label: "Bank complaint escalation in India", href: "/in/categories/banking" }
  ] : slug === "how-to-request-a-refund" ? [
    { label: "Already approved or issued? Trace a missing refund", href: "/guides/refund-not-received" },
    { label: "Escalate an unresolved refund or return complaint", href: "/guides/how-to-escalate-customer-complaint" },
    { label: "Amazon India return and refund help", href: "/in/companies/amazon" },
    { label: "Flipkart refund and return help", href: "/in/companies/flipkart" },
    { label: "Meesho rejected return help", href: "/in/companies/meesho" }
  ] : slug === "how-to-write-professional-complaint-email" ? [
    { label: "Find the verified company support page", href: "/search" },
    { label: "How to escalate a customer complaint", href: "/guides/how-to-escalate-customer-complaint" },
    { label: "What to do when support does not respond", href: "/guides/customer-support-not-responding" },
    { label: "Refund not received help", href: "/guides/refund-not-received" }
  ] : slug === "request-warranty-replacement" ? [
    { label: "How to escalate a customer complaint", href: "/guides/how-to-escalate-customer-complaint" },
    { label: "Write a professional complaint email", href: "/guides/how-to-write-professional-complaint-email" },
    { label: "LG India warranty terms, repair booking and service status", href: "/in/companies/lg-india#lg-quick-support" },
    { label: "Lenovo India warranty and repair status", href: "/in/companies/lenovo#lenovo-india-warranty-actions" },
    { label: "Apple India repair status and support", href: "/in/companies/apple#apple-india-repair-actions" },
    { label: "Dell US warranty and repair support", href: "/us/companies/dell" },
    { label: "Apple US warranty and repair support", href: "/us/companies/apple" },
    { label: "HP US warranty and repair support", href: "/us/companies/hp" },
    { label: "Lenovo US warranty and repair support", href: "/us/companies/lenovo" }
  ] : slug === "how-to-escalate-customer-complaint" ? [
    { label: "What to do when customer support does not respond", href: "/guides/customer-support-not-responding" },
    { label: "Write a professional complaint email", href: "/guides/how-to-write-professional-complaint-email" },
    { label: "How to request a refund", href: "/guides/how-to-request-a-refund" },
    { label: "How to request a warranty replacement", href: "/guides/request-warranty-replacement" }
  ] : slug === "package-delivered-not-received" ? [
    ...postalSupportLinks,
    { label: "FedEx US help for a package marked delivered but missing", href: "/us/companies/fedex#delivery-tracking" },
    { label: "Tracking still pending or invalid? Check the tracking number first", href: "/guides/tracking-number-not-working" }
  ] : slug === "tracking-number-not-working" ? [
    { label: "UPS US tracking and claim support", href: "/us/companies/ups" },
    { label: "Royal Mail UK tracking and missing-item help", href: "/gb/companies/royal-mail" },
    { label: "FedEx US tracking and delivery support", href: "/us/companies/fedex" },
    { label: "DHL Express US tracking support", href: "/us/companies/dhl-express" },
    ...postalSupportLinks,
    { label: "Tracking says delivered? Check the delivery record", href: "/guides/package-delivered-not-received" }
  ] : [];
  const articleLd = { "@context": "https://schema.org", "@type": "Article", headline: guide.title, description: guide.description, dateModified: original.updatedAt, inLanguage: d.htmlLang, mainEntityOfPage: `${siteConfig.url}${localePath(locale, `/guides/${slug}`)}` };
  const faqLd = { "@context": "https://schema.org", "@type": "FAQPage", mainEntity: faq.map(([question, answer]) => ({ "@type": "Question", name: question, acceptedAnswer: { "@type": "Answer", text: answer } })) };
  const categoryDirectoryLinks = [...new Map(relatedCompanies.filter((company) => companyCategories.includes(company.category)).map((company) => [`${company.country}:${company.category}`, { label: `${d.countries[company.country]} · ${(d.categories[company.category] || globalCategories.find((item) => item.slug === company.category))?.name || company.category}`, href: localePath(locale, `/${company.country}/categories/${company.category}`) }])).values()].slice(0, 4);
  return <><Hero locale={locale} currentPath={`/guides/${slug}`} crumbs={[{ label: d.guides.title, href: localePath(locale, "/guides") }, { label: guide.title }]} eyebrow={`${d.guides.updated} ${original.updatedAt} · ${original.readTime}`} title={guide.title} text={guide.description}>
    {showTemplateFirst && <a className="button" href="#complaint-email-template">Jump to the email template</a>}
  </Hero>
    <section className="section"><article className="shell prose-page">
      {showTemplateFirst && templates}
      {showEscalationSummary && <section>
        <h2>What to do if customer support hasn’t resolved your complaint</h2>
        <ol>
          <li>Reply in the existing case with your reference number and explain what’s still unresolved.</li>
          <li>Ask for a written update and a specific outcome, such as a refund decision or a repair status update.</li>
          <li>If the issue remains open, use the company’s published complaints or escalation route and include the previous response.</li>
        </ol>
        <p><a href="#complaint-escalation-template">Jump to the complaint escalation email template</a></p>
      </section>}
      {locale === "en" ? <>{original.sections.map((section) => <section key={section.heading}><h2>{section.heading}</h2><p>{section.body}</p>{section.bullets && <ul>{section.bullets.map((bullet) => <li key={bullet}>{bullet}</li>)}</ul>}</section>)}{enhancements.map((section) => <section key={section.heading}><h2>{section.heading}</h2><p>{section.body}</p>{section.bullets && <ul>{section.bullets.map((bullet) => <li key={bullet}>{bullet}</li>)}</ul>}</section>)}{original.example && <div className="warning-box guide-example"><FileText /><span><b>{original.category === "warranty" ? "Warranty replacement request email template" : relatedLabels.example}:</b>{"\n"}{original.example}</span></div>}{!showTemplateFirst && templates}</> : <><h2>{d.company.complaintTitle}</h2><ol>{d.company.complaintSteps.map((step) => <li key={step}>{step}</li>)}</ol><h2>{d.company.escalationTitle}</h2><p>{d.company.escalationText}</p></>}
      {locale === "en" && original.officialSources?.length ? <section><h2>Official reference examples</h2><p>These sources are country-specific examples. Check the rules and official process that apply to your own purchase and location.</p>{original.officialSources.map((source) => <p key={source.url}><a href={source.url} target="_blank" rel="noopener noreferrer">{source.label} <ExternalLink size={14} /></a><br /><small>{source.note}</small></p>)}</section> : null}
      {contextualLinks.length > 0 && <section><h2>Useful next steps</h2><ul>{contextualLinks.map((item) => <li key={item.href}><Link href={localePath(locale, item.href)}>{item.label}</Link></li>)}</ul></section>}
      <div className="warning-box"><ShieldCheck /><span>{d.company.securityText}</span></div>
      <section className="faq-wrap"><h2>{guide.title} — FAQ</h2><Faqs items={faq} /></section>
      <Link className="button" href={localePath(locale, "/tools/complaint-letter")}>{d.generator.h1}</Link>
      {locale === "en" && <AdSlot slot={process.env.NEXT_PUBLIC_ADSENSE_SLOT_IN_ARTICLE} />}
    </article></section>
    <section className="section soft"><div className="shell"><SectionHead eyebrow={d.guides.related} title={relatedLabels.guides} /><div className="guide-grid">{relatedGuides.map((item) => { const copy = d.guides.items[item.slug]; return copy && <article className="guide-card" key={item.slug}><span className="guide-icon"><FileText /></span><div><h3><Link href={localePath(locale, `/guides/${item.slug}`)}>{copy.title}</Link></h3><p>{copy.description}</p><Link className="inline-link" href={localePath(locale, `/guides/${item.slug}`)}>{d.guides.read} <ArrowRight /></Link></div></article>; })}</div></div></section>
    {categoryDirectoryLinks.length > 0 && <section className="section"><div className="shell"><SectionHead eyebrow={relatedLabels.directory} title={d.home.categoryTitle} /><div className="sidebar-card">{categoryDirectoryLinks.map((item) => <Link href={item.href} key={item.href}>{item.label}</Link>)}</div></div></section>}
    <section className="section"><div className="shell"><SectionHead eyebrow={relatedLabels.directory} title={relatedLabels.companies} text={relatedLabels.note} /><div className="company-grid">{relatedCompanies.map((company) => <GlobalCompanyCard locale={locale} company={company} key={`${company.country}-${company.slug}`} />)}</div></div></section>
    <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(articleLd) }} /><script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(faqLd) }} /></>;
}
async function Search({ locale, query, country, category, support }: { locale: Locale; query: string; country: string; category: string; support: string }) {
  const countryCode = normalizeCountryCode(country) || country;
  const d = getDictionary(locale); const stop = new Set(["customer", "care", "number", "support", "help", "official", "how", "to", "about", "the"]); const normalizedQuery = query.trim().toLowerCase(); const terms = normalizedQuery.split(/\s+/).filter((term) => term.length > 2 && !stop.has(term));
  const allCompanies = await getPublishedCompanies();
  const companyQuery = normalizedQuery.match(/[\p{L}\p{N}]+/gu)?.join(" ") || "";
  const brandMatches = allCompanies.flatMap((company) =>
    [company.name, ...(company.aliases || [])].flatMap((value) => {
      const name = value.toLowerCase().match(/[\p{L}\p{N}]+/gu)?.join(" ") || "";
      return name.length >= 2 && (companyQuery === name || companyQuery.startsWith(name + " "))
        ? [{ slug: company.slug, length: name.length }]
        : [];
    })
  );
  const longestBrandMatch = Math.max(0, ...brandMatches.map((match) => match.length));
  const requestedBrands = new Set(brandMatches.filter((match) => match.length === longestBrandMatch).map((match) => match.slug));
  const impliedCountry = requestedBrands.size > 0 && !countryCode
    ? countries.find((entry) => (companyQuery + " ").includes(" " + entry.name.toLowerCase() + " ") && allCompanies.some((item) => item.country === entry.code))?.code
    : undefined;
  const effectiveCountry = countryCode || impliedCountry;
  const results = allCompanies.map((company) => {
    const names = [company.name, ...(company.aliases || [])].map((item) => item.toLowerCase());
    const issueText = `${company.commonIssues.join(" ")} ${(company.supportTypes || []).join(" ")}`.toLowerCase();
    const contactText = `${company.phone || ""} ${company.tollFree || ""} ${company.technicalSupportPhone || ""} ${company.salesSupportPhone || ""} ${company.email || ""} ${company.whatsapp || ""}`.toLowerCase();
    const bodyText = `${company.summary} ${company.category} ${company.refundCancellation || ""} ${company.replacement || ""} ${company.deliveryTracking || ""} ${company.billingPayment || ""} ${company.warranty || ""} ${company.complaintSteps.join(" ")} ${company.escalation}`.toLowerCase();
    let score = !terms.length ? 1 : 0;
    if (normalizedQuery && names.some((name) => name === normalizedQuery)) score += 100;
    else if (normalizedQuery && names.some((name) => name.startsWith(normalizedQuery))) score += 50;
    for (const term of terms) {
      if (names.some((name) => name.includes(term))) score += 20;
      if (issueText.includes(term)) score += 8;
      if (contactText.includes(term)) score += 12;
      if (bodyText.includes(term)) score += 2;
    }
    const supportMatch = !support || (support === "phone" ? Boolean(company.phone || company.tollFree || company.technicalSupportPhone) : support === "refund" ? Boolean(company.refundCancellation) : support === "warranty" ? Boolean(company.warranty) : support === "complaint" ? Boolean(company.complaintSteps.length) : true);
    const brandMatch = !requestedBrands.size || requestedBrands.has(company.slug);
    const filterMatch = brandMatch && (!effectiveCountry || company.country === effectiveCountry) && (!category || company.category === category) && supportMatch;
    return { company, score: filterMatch ? score : 0 };
  }).filter((item) => item.score > 0).sort((a, b) => b.score - a.score || a.company.name.localeCompare(b.company.name)).map((item) => item.company);
  const guideResults = Object.entries(d.guides.items).filter(([, guide]) => !terms.length || terms.some((term) => `${guide.title} ${guide.description}`.toLowerCase().includes(term))).slice(0, 6);
  const matchedCompanyPaths = new Set(results.map((company) => `/${company.country}/companies/${company.slug}`));
  const intentTargets = findKeywordTargets(query, 5, (target) => {
    if (target.targetPage.includes("/companies/")) return matchedCompanyPaths.has(target.targetPage);
    if (target.targetPage.includes("/categories/")) {
      return !requestedBrands.size && (!effectiveCountry || target.targetCountry === effectiveCountry) &&
        (!category || target.targetPage.endsWith(`/${category}`));
    }
    return !requestedBrands.size || normalizedQuery.includes(target.keyword.toLowerCase());
  });
  const analyticsResultCount = new Set([...results.map((item) => `company:${item.country}:${item.slug}`), ...guideResults.map(([slug]) => `guide:${slug}`), ...intentTargets.map((item) => `intent:${item.targetPage}`)]).size;
  return <><SearchAnalytics query={query} resultCount={analyticsResultCount} /><Hero locale={locale} currentPath="/search" crumbs={[{ label: d.nav.search }]} eyebrow="Global directory" title="Search company support worldwide" text="Search verified company pages, complaint guides and support tools. Use filters only when you need to narrow the results." />
    <section className="section"><div className="shell">
      <form className="search-filters" action={localePath(locale, "/search")} method="get"><input name="q" defaultValue={query} aria-label="Company or customer issue" placeholder="Company or issue — refund, delivery, warranty…" /><input name="country" list="search-country-list" defaultValue={countryCode} aria-label="Country filter" placeholder="All countries" autoComplete="off" /><datalist id="search-country-list">{countries.map((item) => <option key={item.code} value={item.code}>{item.flag} {d.countries[item.code] || item.name}</option>)}</datalist><select name="category" defaultValue={category} aria-label="Category filter"><option value="">All categories</option>{globalCategories.map((item) => <option key={item.slug} value={item.slug}>{(d.categories[item.slug] || item).name}</option>)}</select><select name="support" defaultValue={support} aria-label="Support type filter"><option value="">All support types</option><option value="phone">Verified phone</option><option value="refund">Refund & cancellation</option><option value="warranty">Warranty & repair</option><option value="complaint">Complaint escalation</option></select><button className="button" type="submit">Search</button></form>
      <p className="search-summary">{results.length} verified company {results.length === 1 ? "result" : "results"}{query ? ` for “${query}”` : ""}</p>
      {intentTargets.length > 0 && <section className="result-section"><SectionHead eyebrow="Best match" title="Recommended next step" /><div className="guide-grid">{intentTargets.map((target) => { const guideSlug = target.targetPage.startsWith("/guides/") ? target.targetPage.split("/").pop() : null; const targetTitle = guideSlug && d.guides.items[guideSlug] ? d.guides.items[guideSlug].title : target.targetPage === "/tools/complaint-letter" ? d.generator.h1 : target.targetTitle; return <article className="guide-card" key={target.targetPage}><span className="guide-icon"><ArrowRight /></span><div><span className="eyebrow">{target.searchIntent.replaceAll("-", " ")}</span><h3><Link href={localePath(locale, target.targetPage)}>{targetTitle}</Link></h3><p>Matched to: {target.keyword}</p><Link className="inline-link" href={localePath(locale, target.targetPage)}>Open best match <ArrowRight /></Link></div></article>; })}</div></section>}
      <section className="result-section"><SectionHead eyebrow="Company support" title="Verified company pages" /><div className="company-grid">{results.map((company) => <GlobalCompanyCard locale={locale} company={company} key={`${company.country}-${company.slug}`} />)}</div>{!results.length && <div className="content-card"><h2>No verified company match yet</h2><p>Try a broader issue or category. ResolveNexa does not publish unverified contact details.</p></div>}</section>
      {guideResults.length > 0 && <section className="result-section"><SectionHead eyebrow="Guides" title="Related complaint and support guides" /><div className="guide-grid">{guideResults.map(([guideSlug, guide]) => <article className="guide-card" key={guideSlug}><span className="guide-icon"><FileText /></span><div><h3><Link href={localePath(locale, `/guides/${guideSlug}`)}>{guide.title}</Link></h3><p>{guide.description}</p><Link className="inline-link" href={localePath(locale, `/guides/${guideSlug}`)}>{d.guides.read} <ArrowRight /></Link></div></article>)}</div></section>}
      <section className="result-section"><SectionHead eyebrow="Complaint tool" title="Create a professional complaint message" /><Link href={localePath(locale, "/tools/complaint-letter")} className="tool-card"><span><FileText /></span><h3>{d.generator.h1}</h3><p>{d.generator.seoDescription}</p><b>{d.home.openTool} <ArrowRight size={15} /></b></Link></section>
    </div></section></>;
}
function Static({ locale, name }: { locale: Locale; name: typeof staticNames[number] }) {
  const d = getDictionary(locale);
  const key = name === "privacy-policy" ? "privacy" : name as keyof typeof d.static;
  const [title, body] = d.static[key];
  const englishPage = locale === "en" ? staticInfoPages[key as keyof typeof staticInfoPages] : undefined;
  return <><Hero locale={locale} currentPath={`/${name}`} crumbs={[{ label: title }]} eyebrow="ResolveNexa" title={title} text={englishPage?.description || body} /><section className="section"><article className="shell prose-page">{englishPage ? englishPage.sections.map(([heading, text]) => <section key={heading}><h2>{heading}</h2><p>{text}</p></section>) : <><p>{body}</p><p>{d.footer.safetyText}</p></>}{locale === "en" && name === "contact" && <ReportForm pageUrl={localePath(locale, "/contact")} />}</article></section></>;
}

function Hero({ locale, currentPath, crumbs, eyebrow, title, text, children }: { locale: Locale; currentPath: string; crumbs: BreadcrumbItem[]; eyebrow: string; title: string; text: string; children?: React.ReactNode }) { return <section className="page-hero"><div className="shell"><Breadcrumbs locale={locale} items={crumbs} currentPath={currentPath} /><span className="eyebrow">{eyebrow}</span><h1>{title}</h1><p>{text}</p>{children}</div></section>; }
function SectionHead({ eyebrow, title, text }: { eyebrow: string; title: string; text?: string }) { return <div className="section-head"><div><span className="eyebrow">{eyebrow}</span><h2>{title}</h2>{text && <p className="section-note">{text}</p>}</div></div>; }
function Faqs({ items }: { items: [string, string][] }) { return <div>{items.map(([q, a]) => <details key={q}><summary>{q}</summary><p>{a}</p></details>)}</div>; }
function Info({ label, value, muted = false }: { label: string; value: string; muted?: boolean }) { return <div className="info-row"><span>{label}</span><b className={muted ? "support-unverified" : ""}>{value}</b></div>; }
function GuideCards({ locale, limit, slugs }: { locale: Locale; limit?: number; slugs?: string[] }) { const d = getDictionary(locale); const source = slugs?.map((slug) => [slug, d.guides.items[slug]] as const).filter((item): item is readonly [string, NonNullable<typeof item[1]>] => Boolean(item[1])) || Object.entries(d.guides.items); const items = source.slice(0, limit); return <div className="guide-grid">{items.map(([slug, guide]) => <article className="guide-card" key={slug}><span className="guide-icon"><FileText /></span><div><h3><Link href={localePath(locale, `/guides/${slug}`)}>{guide.title}</Link></h3><p>{guide.description}</p><Link className="inline-link" href={localePath(locale, `/guides/${slug}`)}>{d.guides.read} <ArrowRight /></Link></div></article>)}</div>; }
