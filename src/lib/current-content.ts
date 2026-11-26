import "server-only";
import { createClient } from "@supabase/supabase-js";
import { cacheLife, cacheTag } from "next/cache";
import { supabaseConfig } from "@/lib/admin/config";
import { defaultContent, isSectionKey, resolveSection, type SiteContent } from "@/lib/site-content";

export const CONTENT_CACHE_TAG = "content";

/**
 * The website's editable text and images. Cached, expired at once when the dashboard saves.
 * If the database can't answer, the built-in content is shown.
 */
export async function getSiteContent(): Promise<SiteContent> {
  "use cache";
  cacheTag(CONTENT_CACHE_TAG);
  cacheLife("minutes");

  const content = defaultContent();
  const config = supabaseConfig();
  if (!config) return content;

  const supabase = createClient(config.url, config.publishableKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data, error } = await supabase.from("site_content").select("key,data");
  if (error) {
    console.warn("[content] using built-in content:", error.message);
    return content;
  }
  for (const row of data) if (isSectionKey(row.key)) content[row.key] = resolveSection(row.key, row.data);
  return content;
}
