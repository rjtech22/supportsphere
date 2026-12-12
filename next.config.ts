import type { NextConfig } from "next";

const seoBaseUrl = (process.env.NEXT_PUBLIC_SITE_URL || "https://resolvenexa.vercel.app").replace(/\/+$/, "");
const localeHomeAlternates = ["en", "ta", "hi", "fr"].map((locale) => `<${seoBaseUrl}/${locale}>; rel="alternate"; hreflang="${locale}"`).concat(`<${seoBaseUrl}/en>; rel="alternate"; hreflang="x-default"`).join(", ");

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  trailingSlash: false,
  images: {
    remotePatterns: [{ protocol: "https", hostname: "www.google.com", pathname: "/s2/favicons" }]
  },
  async redirects() {
    return [
      { source: "/", destination: "/en", permanent: true },
      { source: "/company/:slug", destination: "/en/search?q=:slug", permanent: true },
      { source: "/category/courier", destination: "/en/in/categories/courier-delivery", permanent: true },
      { source: "/category/e-commerce", destination: "/en/in/categories/e-commerce", permanent: true },
      { source: "/category/telecom", destination: "/en/in/categories/telecom", permanent: true },
      { source: "/category/banks", destination: "/en/in/categories/banking", permanent: true },
      { source: "/category/appliances", destination: "/en/in/categories/home-appliances", permanent: true },
      { source: "/category/travel", destination: "/en/in/categories/travel", permanent: true },
      { source: "/uk", destination: "/en/gb", permanent: true },
      { source: "/uk/:rest*", destination: "/en/gb/:rest*", permanent: true },
      { source: "/:locale(en|ta|hi|fr)/uk", destination: "/:locale/gb", permanent: true },
      { source: "/:locale(en|ta|hi|fr)/uk/:rest*", destination: "/:locale/gb/:rest*", permanent: true },
      { source: "/:country(us|in|gb|ca|au)", destination: "/en/:country", permanent: true },
      { source: "/:country(us|in|gb|ca|au)/:rest*", destination: "/en/:country/:rest*", permanent: true },
      { source: "/guides", destination: "/en/guides", permanent: true },
      { source: "/guides/:slug", destination: "/en/guides/:slug", permanent: true },
      { source: "/tools/complaint-letter", destination: "/en/tools/complaint-letter", permanent: true },
      { source: "/tools/refund-email", destination: "/en/guides/refund-not-received", statusCode: 301 },
      { source: "/tools/delivery-delay", destination: "/en/guides/complain-about-delayed-delivery", statusCode: 301 },
      { source: "/tools/bank-transaction", destination: "/en/guides/resolve-billing-dispute", statusCode: 301 },
      { source: "/tools/warranty-complaint", destination: "/en/guides/request-warranty-replacement", statusCode: 301 },
      { source: "/tools/follow-up-email", destination: "/en/guides/customer-support-not-responding", statusCode: 301 },
      { source: "/search", destination: "/en/search", permanent: true },
      { source: "/about", destination: "/en/about", permanent: true },
      { source: "/contact", destination: "/en/contact", permanent: true },
      { source: "/privacy-policy", destination: "/en/privacy-policy", permanent: true },
      { source: "/terms", destination: "/en/terms", permanent: true },
      { source: "/disclaimer", destination: "/en/disclaimer", permanent: true }
    ];
  },
  async headers() {
    return [
      {
        source: "/:locale(en|ta|hi|fr)",
        headers: [{ key: "Link", value: localeHomeAlternates }]
      },
      {
        source: "/(.*)",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "X-Frame-Options", value: "SAMEORIGIN" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" }
        ]
      },
      {
        source: "/:locale(en|ta|hi|fr)/search",
        headers: [{ key: "Referrer-Policy", value: "no-referrer" }]
      }
    ];
  }
};

export default nextConfig;
