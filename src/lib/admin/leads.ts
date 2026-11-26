import type { SupabaseClient } from "@supabase/supabase-js";

export const STATUSES = ["new", "contacted", "closed"] as const;
export type Status = (typeof STATUSES)[number];

export const INTENT_LABELS = {
  updates: "Event sign-up",
  callback: "Call back",
  contact: "Enquiry",
} as const;
export type Intent = keyof typeof INTENT_LABELS;

export type Lead = {
  id: string;
  created_at: string;
  intent: Intent;
  name: string;
  email: string;
  phone: string;
  preferred: string | null;
  enquiry: string | null;
  message: string | null;
  utm_source: string;
  utm_medium: string;
  utm_campaign: string;
  referrer: string;
  status: Status;
  notes: string;
};

export type Filters = { q: string; status: Status | ""; intent: Intent | "" };

export function parseFilters(params: Record<string, string | string[] | undefined>): Filters {
  const one = (key: string) => {
    const v = params[key];
    return (Array.isArray(v) ? v[0] : v) ?? "";
  };
  const status = one("status");
  const intent = one("intent");
  return {
    // Strip the characters that carry meaning inside a PostgREST filter expression.
    q: one("q").replace(/[,()*%\\"]/g, " ").trim().slice(0, 80),
    status: (STATUSES as readonly string[]).includes(status) ? (status as Status) : "",
    intent: Object.hasOwn(INTENT_LABELS, intent) ? (intent as Intent) : "",
  };
}

export function leadQuery(supabase: SupabaseClient, { q, status, intent }: Filters) {
  let query = supabase
    .from("leads")
    .select("*", { count: "exact" })
    .order("created_at", { ascending: false });
  if (status) query = query.eq("status", status);
  if (intent) query = query.eq("intent", intent);
  if (q) query = query.or(`name.ilike.*${q}*,email.ilike.*${q}*,phone.ilike.*${q}*`);
  return query;
}

/** Sierra Leone keeps GMT, so UTC is also the studio's local time. */
export const formatWhen = (iso: string) =>
  new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeStyle: "short", timeZone: "UTC" }).format(
    new Date(iso),
  );
