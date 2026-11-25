/** Attribution captured once per page load; every conversion rides it. */
type Attribution = Record<
  "utm_source" | "utm_medium" | "utm_campaign" | "utm_content" | "utm_term" | "referrer",
  string
>;

let cached: Attribution | null = null;

export function getAttribution(): Attribution {
  if (cached) return cached;
  const p = new URLSearchParams(window.location.search);
  cached = {
    utm_source: p.get("utm_source") || "",
    utm_medium: p.get("utm_medium") || "",
    utm_campaign: p.get("utm_campaign") || "",
    utm_content: p.get("utm_content") || "",
    utm_term: p.get("utm_term") || "",
    referrer: document.referrer || "",
  };
  return cached;
}

declare global {
  interface Window {
    dataLayer?: Record<string, unknown>[];
  }
}

/** Every conversion goes through here as a dataLayer push (a no-op without GTM). */
export function track(event: string, data: Record<string, unknown> = {}) {
  try {
    window.dataLayer = window.dataLayer || [];
    window.dataLayer.push({ event, ...getAttribution(), ...data });
  } catch {
    /* tracking must never break the page */
  }
}
