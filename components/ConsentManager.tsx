"use client";

import { useEffect, useState } from "react";
import { analyticsConsentStatus, analyticsStorageKey, readConsent, revocationPending, saveConsent, synchronizeAnalyticsConsent } from "@/lib/analytics";

type Choice = "granted" | "denied";
const openEvent = "resolvenexa:open-consent";

function notifyChoice(choice: Choice) {
  window.dispatchEvent(new CustomEvent("resolvenexa:consent", { detail: choice }));
}

export function ConsentManager() {
  const [open, setOpen] = useState(false);
  const [pending, setPending] = useState(false);
  useEffect(() => {
    const refreshPending = () => setPending(revocationPending());
    const onStorage = (event: StorageEvent) => {
      if (analyticsStorageKey(event.key)) refreshPending();
    };
    refreshPending();
    window.addEventListener(analyticsConsentStatus, refreshPending);
    window.addEventListener("storage", onStorage);
    const saved = readConsent();
    if (saved) {
      synchronizeAnalyticsConsent();
      notifyChoice(saved);
    } else window.setTimeout(() => setOpen(true), 0);
    const reopen = () => setOpen(true);
    window.addEventListener(openEvent, reopen);
    return () => {
      window.removeEventListener(openEvent, reopen);
      window.removeEventListener(analyticsConsentStatus, refreshPending);
      window.removeEventListener("storage", onStorage);
    };
  }, []);
  function choose(choice: Choice) { saveConsent(choice); notifyChoice(readConsent() || "denied"); setOpen(false); }
  if (!open && !pending) return null;
  if (!open) return <aside className="consent-banner" role="status">Optional analytics is off. Server confirmation is pending.</aside>;
  return <aside id="privacy-choices" className="consent-banner" role="dialog" aria-label="Privacy choices" aria-live="polite"><div><b>Privacy choices</b><p>Allow analytics and advertising cookies to help us measure useful pages and support the site. You can continue with optional cookies disabled.</p></div><div className="consent-actions"><button className="secondary-button" onClick={() => choose("denied")}>Reject optional</button><button className="button small" onClick={() => choose("granted")}>Accept</button></div></aside>;
}

export function ConsentSettingsButton({ label }: { label: string }) {
  return <button type="button" className="consent-settings" aria-controls="privacy-choices" onClick={() => window.dispatchEvent(new Event(openEvent))}>{label}</button>;
}

export function AdSenseLoader({ client, enabled = false }: { client?: string; enabled?: boolean }) {
  useEffect(() => {
    if (!enabled || !/^ca-pub-\d{16}$/.test(client || "")) return;
    const load = (choice: Choice | null) => {
      if (choice !== "granted" || document.querySelector(`script[data-resolvenexa-ads]`)) return;
      const script = document.createElement("script"); script.async = true; script.crossOrigin = "anonymous";
      script.src = `https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${client}`;
      script.dataset.resolvenexaAds = "true"; document.head.appendChild(script);
    };
    load(readConsent());
    const listener = (event: Event) => load((event as CustomEvent<Choice>).detail);
    window.addEventListener("resolvenexa:consent", listener);
    return () => window.removeEventListener("resolvenexa:consent", listener);
  }, [client, enabled]);
  return null;
}
