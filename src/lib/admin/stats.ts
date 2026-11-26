import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { HIRE_TYPE } from "@/lib/content";
import type { Lead } from "./leads";

export async function overview(supabase: SupabaseClient) {
  const count = () => supabase.from("leads").select("id", { count: "exact", head: true });
  const weekAgo = new Date(new Date().getTime() - 7 * 24 * 60 * 60 * 1000).toISOString();

  const [total, fresh, updates, callback, contact, hire, week, recent] = await Promise.all([
    count(),
    count().eq("status", "new"),
    count().eq("intent", "updates"),
    count().eq("intent", "callback"),
    count().eq("intent", "contact"),
    count().eq("enquiry", HIRE_TYPE),
    count().gte("created_at", weekAgo),
    supabase.from("leads").select("*").order("created_at", { ascending: false }).limit(6),
  ]);

  return {
    failed: Boolean(total.error || recent.error),
    total: total.count ?? 0,
    fresh: fresh.count ?? 0,
    updates: updates.count ?? 0,
    callback: callback.count ?? 0,
    contact: contact.count ?? 0,
    hire: hire.count ?? 0,
    week: week.count ?? 0,
    recent: (recent.data ?? []) as Lead[],
  };
}
