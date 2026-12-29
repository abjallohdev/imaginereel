import "server-only";
import { createClient } from "@supabase/supabase-js";
import { cacheLife, cacheTag } from "next/cache";
import { supabaseConfig } from "@/lib/admin/config";
import { FALLBACK_EVENT, fromRow, type EventRow, type SiteEvent } from "@/lib/events";

export const EVENT_CACHE_TAG = "event";

/** Set to false to show the event on the website again. */
const HIDE_EVENT = true;

/**
 * The event the website promotes: the next published one that hasn't ended. Cached, expired
 * at once when the dashboard saves, and re-read about every minute so a finished event drops off.
 * If the database can't answer (not set up, or paused) the built-in event stands in.
 */
export async function getCurrentEvent(): Promise<SiteEvent | null> {
  "use cache";
  cacheTag(EVENT_CACHE_TAG);
  cacheLife("minutes");
  if (HIDE_EVENT) return null;

  const now = new Date();
  const fallback = Date.parse(FALLBACK_EVENT.endsAt) > now.getTime() ? FALLBACK_EVENT : null;
  const config = supabaseConfig();
  if (!config) return fallback;

  // The publishable key: row-level security only ever returns published events.
  const supabase = createClient(config.url, config.publishableKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data, error } = await supabase
    .from("events")
    .select("*")
    .eq("published", true)
    .gt("ends_at", now.toISOString())
    .order("starts_at")
    .limit(1);

  if (error) {
    console.warn("[event] using the built-in event:", error.message);
    return fallback;
  }
  return data[0] ? fromRow(data[0] as EventRow) : null;
}
