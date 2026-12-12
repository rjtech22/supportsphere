"use client";

import { useEffect, useRef } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { analyticsConsentStatus, analyticsStorageKey, observeAnalyticsNavigation, restoreAnalytics,
  suspendAnalytics, synchronizeAnalyticsConsent, trackEvent } from "@/lib/analytics";

export function RouteAnalytics() {
  const pathname = usePathname();
  const search = useSearchParams().toString();
  const previousPath = useRef<string | null>(null);

  useEffect(() => {
    function storageChanged(event: StorageEvent) {
      if (analyticsStorageKey(event.key)) synchronizeAnalyticsConsent();
    }
    function pageRestored(event: PageTransitionEvent) {
      if (event.persisted) restoreAnalytics();
    }
    window.addEventListener("storage", storageChanged);
    window.addEventListener("online", synchronizeAnalyticsConsent);
    window.addEventListener("pagehide", suspendAnalytics);
    window.addEventListener("pageshow", pageRestored);
    return () => {
      window.removeEventListener("storage", storageChanged);
      window.removeEventListener("online", synchronizeAnalyticsConsent);
      window.removeEventListener("pagehide", suspendAnalytics);
      window.removeEventListener("pageshow", pageRestored);
    };
  }, []);

  useEffect(() => {
    function matchesRoute() {
      return window.location.pathname === pathname && new URLSearchParams(window.location.search).toString() === search;
    }

    function trackRoute() {
      if (!matchesRoute() || previousPath.current === pathname) return;
      const parts = pathname.split("/").filter(Boolean);
      const [locale, country, section, slug] = parts;
      let sent = false;
      if (section === "companies" && slug) sent = trackEvent("company_view", { locale, country, company: slug });
      else if (section === "categories" && slug) sent = trackEvent("category_view", { locale, country, category: slug });
      else if (locale === "company" && country) sent = trackEvent("company_view", { company: country });
      else if (locale === "category" && country) sent = trackEvent("category_view", { category: country });
      else if (country === "guides" && section) sent = trackEvent("guide_view", { locale, guide: section });
      else sent = true;
      if (sent) previousPath.current = pathname;
    }

    function onStorage(event: StorageEvent) {
      if (analyticsStorageKey(event.key)) trackRoute();
    }

    if (matchesRoute()) observeAnalyticsNavigation();
    trackRoute();
    window.addEventListener(analyticsConsentStatus, trackRoute);
    window.addEventListener("storage", onStorage);
    return () => {
      window.removeEventListener(analyticsConsentStatus, trackRoute);
      window.removeEventListener("storage", onStorage);
    };
  }, [pathname, search]);

  return null;
}
