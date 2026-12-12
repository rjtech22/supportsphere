"use client";

import { useEffect } from "react";
import { analyticsConsentStatus, analyticsStorageKey, trackSearchResults } from "@/lib/analytics";

export function SearchAnalytics({ query, resultCount }: { query: string; resultCount: number }) {
  useEffect(() => {
    if (!query.trim()) return;
    function track() {
      if (new URLSearchParams(location.search).get("q")?.trim() === query.trim()) trackSearchResults(resultCount);
    }
    function onStorage(event: StorageEvent) {
      if (analyticsStorageKey(event.key)) track();
    }
    track();
    window.addEventListener(analyticsConsentStatus, track);
    window.addEventListener("storage", onStorage);
    return () => {
      window.removeEventListener(analyticsConsentStatus, track);
      window.removeEventListener("storage", onStorage);
    };
  }, [query, resultCount]);
  return null;
}
