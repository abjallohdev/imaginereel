"use server";

import { revalidatePath, updateTag } from "next/cache";
import { z } from "zod";
import { EVENT_CACHE_TAG } from "@/lib/current-event";
import { eventSchema, toRow, type EventValues } from "@/lib/events";
import { requireArea } from "./auth";
import { storeImage } from "./upload";

/** Make the website and the dashboard show the change straight away. */
function refresh() {
  updateTag(EVENT_CACHE_TAG);
  revalidatePath("/admin", "layout");
}

export async function saveEvent(id: string | null, values: EventValues): Promise<{ id?: string; error?: string }> {
  const { supabase } = await requireArea("website");
  const parsed = eventSchema.safeParse(values);
  if (!parsed.success || (id !== null && !z.uuid().safeParse(id).success)) {
    return { error: "Please check the highlighted fields." };
  }

  const row = toRow(parsed.data);
  const query = id ? supabase.from("events").update(row).eq("id", id) : supabase.from("events").insert(row);
  const { data, error } = await query.select("id");
  if (error || !data?.length) return { error: "Couldn’t save. Please try again." };

  refresh();
  return { id: data[0].id as string };
}

export async function deleteEvent(id: string): Promise<{ error?: string }> {
  const { supabase } = await requireArea("website");
  if (!z.uuid().safeParse(id).success) return { error: "Invalid input." };

  const { data, error } = await supabase.from("events").delete().eq("id", id).select("id");
  if (error || !data?.length) return { error: "Couldn’t delete. Please try again." };
  refresh();
  return {};
}

export async function uploadEventImage(form: FormData) {
  const { supabase } = await requireArea("website");
  return storeImage(supabase, "event-media", form);
}
