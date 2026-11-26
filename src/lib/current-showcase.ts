import "server-only";
import { createClient } from "@supabase/supabase-js";
import { cacheLife, cacheTag } from "next/cache";
import { supabaseConfig } from "@/lib/admin/config";
import type { PublicTestimonial, PublicWork, Service } from "@/lib/showcase";

export const SHOWCASE_CACHE_TAG = "showcase";

export type Showcase = { services: Service[]; work: PublicWork[]; testimonials: PublicTestimonial[] };

/**
 * Everything the website shows from the studio's records. Read as an anonymous visitor, so the
 * database itself withholds drafts and internal columns. Empty if it can't answer.
 */
export async function getShowcase(): Promise<Showcase> {
  "use cache";
  cacheTag(SHOWCASE_CACHE_TAG);
  cacheLife("minutes");

  const empty: Showcase = { services: [], work: [], testimonials: [] };
  const config = supabaseConfig();
  if (!config) return empty;

  const supabase = createClient(config.url, config.publishableKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const [services, work, testimonials] = await Promise.all([
    supabase
      .from("services")
      .select("id,name,category,description,pricing_model,base_price,currency,addons,delivery_time,available,featured")
      .eq("available", true)
      .order("featured", { ascending: false })
      .order("name"),
    supabase
      .from("portfolio_items")
      .select("id,title,category,summary,client_credit,image_url,video_url,featured,published_at")
      .eq("status", "published")
      .order("featured", { ascending: false })
      .order("published_at", { ascending: false }),
    supabase
      .from("testimonials")
      .select("id,quote,author,role")
      .eq("status", "published")
      .order("created_at", { ascending: false }),
  ]);
  const failed = services.error ?? work.error ?? testimonials.error;
  if (failed) console.warn("[showcase] not available:", failed.message);
  return {
    services: (services.data as Service[] | null) ?? [],
    work: (work.data as PublicWork[] | null) ?? [],
    testimonials: (testimonials.data as PublicTestimonial[] | null) ?? [],
  };
}
