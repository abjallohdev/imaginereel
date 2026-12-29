"use server";

import { revalidatePath, updateTag } from "next/cache";
import { CONTENT_CACHE_TAG } from "@/lib/current-content";
import { isSectionKey, sectionSchema, type SectionKey, type SectionValues } from "@/lib/site-content";
import { requireArea } from "./auth";
import { storeImage } from "./upload";

function refresh() {
  updateTag(CONTENT_CACHE_TAG);
  revalidatePath("/admin", "layout");
}

export async function saveSection(key: SectionKey, values: SectionValues): Promise<{ error?: string }> {
  const { supabase } = await requireArea("website");
  if (!isSectionKey(key)) return { error: "Unknown section." };
  const parsed = sectionSchema(key).safeParse(values);
  if (!parsed.success) return { error: "Please check the highlighted fields." };

  const { data, error } = await supabase.from("site_content").upsert({ key, data: parsed.data }).select("key");
  if (error?.code === "23514") {
    const file = key === "social" ? "014-social-links.sql" : "012-section-headings.sql";
    return { error: `Run supabase/${file} in the Supabase SQL editor first.` };
  }
  if (error || !data?.length) return { error: "Couldn’t save. Please try again." };
  refresh();
  return {};
}

/** Forget the edits to one section, so the built-in content shows again. */
export async function resetSection(key: SectionKey): Promise<{ error?: string }> {
  const { supabase } = await requireArea("website");
  if (!isSectionKey(key)) return { error: "Unknown section." };
  const { error } = await supabase.from("site_content").delete().eq("key", key);
  if (error) return { error: "Couldn’t reset. Please try again." };
  refresh();
  return {};
}

export async function uploadSiteImage(form: FormData) {
  const { supabase } = await requireArea("website");
  return storeImage(supabase, "site-media", form);
}
