import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";

const MAX_BYTES = 4 * 1024 * 1024;

/** Trust the bytes, not the file name or the browser's type: only real JPEG, PNG or WebP. */
function sniff(bytes: Uint8Array) {
  const ascii = (from: number, to: number) => String.fromCharCode(...bytes.subarray(from, to));
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return { ext: "jpg", type: "image/jpeg" };
  if (bytes[0] === 0x89 && ascii(1, 4) === "PNG") return { ext: "png", type: "image/png" };
  if (ascii(0, 4) === "RIFF" && ascii(8, 12) === "WEBP") return { ext: "webp", type: "image/webp" };
  return null;
}

/** Stores the form's "file" in a public bucket. Callers must have checked the admin role. */
export async function storeImage(
  supabase: SupabaseClient,
  bucket: "event-media" | "site-media" | "portfolio-media",
  form: FormData,
): Promise<{ url?: string; error?: string }> {
  const file = form.get("file");
  if (!(file instanceof File) || file.size === 0) return { error: "Choose an image." };
  if (file.size > MAX_BYTES) return { error: "Images must be 4 MB or smaller." };

  const bytes = new Uint8Array(await file.arrayBuffer());
  const kind = sniff(bytes);
  if (!kind) return { error: "Use a JPG, PNG or WebP image." };

  const path = `${crypto.randomUUID()}.${kind.ext}`;
  const { error } = await supabase.storage.from(bucket).upload(path, bytes, { contentType: kind.type });
  if (error) return { error: "Upload failed. Check that the SQL setup has been run." };

  return { url: supabase.storage.from(bucket).getPublicUrl(path).data.publicUrl };
}

/** Paperwork: the same image check, or a real PDF. */
export function sniffPaper(bytes: Uint8Array) {
  if (String.fromCharCode(...bytes.subarray(0, 5)) === "%PDF-") return { ext: "pdf", type: "application/pdf" };
  return sniff(bytes);
}
