"use server";

import { revalidatePath, updateTag } from "next/cache";
import { z } from "zod";
import { EVENT_CACHE_TAG } from "@/lib/current-event";
import { eventSchema, toRow, type EventValues } from "@/lib/events";
import { requireAdmin } from "./auth";

const BUCKET = "event-media";
const MAX_BYTES = 4 * 1024 * 1024;

/** Make the website and the dashboard show the change straight away. */
function refresh() {
  updateTag(EVENT_CACHE_TAG);
  revalidatePath("/admin", "layout");
}

export async function saveEvent(id: string | null, values: EventValues): Promise<{ id?: string; error?: string }> {
  const { supabase } = await requireAdmin();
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
  const { supabase } = await requireAdmin();
  if (!z.uuid().safeParse(id).success) return { error: "Invalid input." };

  const { data, error } = await supabase.from("events").delete().eq("id", id).select("id");
  if (error || !data?.length) return { error: "Couldn’t delete. Please try again." };
  refresh();
  return {};
}

/** Trust the bytes, not the file name or the browser's type: only real JPEG, PNG or WebP. */
function sniff(bytes: Uint8Array) {
  const ascii = (from: number, to: number) => String.fromCharCode(...bytes.subarray(from, to));
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return { ext: "jpg", type: "image/jpeg" };
  if (bytes[0] === 0x89 && ascii(1, 4) === "PNG") return { ext: "png", type: "image/png" };
  if (ascii(0, 4) === "RIFF" && ascii(8, 12) === "WEBP") return { ext: "webp", type: "image/webp" };
  return null;
}

export async function uploadEventImage(form: FormData): Promise<{ url?: string; error?: string }> {
  const { supabase } = await requireAdmin();
  const file = form.get("file");
  if (!(file instanceof File) || file.size === 0) return { error: "Choose an image." };
  if (file.size > MAX_BYTES) return { error: "Images must be 4 MB or smaller." };

  const bytes = new Uint8Array(await file.arrayBuffer());
  const kind = sniff(bytes);
  if (!kind) return { error: "Use a JPG, PNG or WebP image." };

  const path = `${crypto.randomUUID()}.${kind.ext}`;
  const { error } = await supabase.storage.from(BUCKET).upload(path, bytes, { contentType: kind.type });
  if (error) return { error: "Upload failed. Check that 002-events.sql has been run." };

  return { url: supabase.storage.from(BUCKET).getPublicUrl(path).data.publicUrl };
}
