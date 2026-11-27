"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireArea } from "@/lib/admin/auth";
import { sniffPaper } from "@/lib/admin/upload";

/**
 * Attach the signed copy to a record. The database decides whether this person may see that
 * record at all; if they can't, both the lookup and the upload are refused.
 */
export async function uploadAgreementFile(id: string, form: FormData): Promise<{ error?: string }> {
  const { supabase } = await requireArea("paperwork");
  const file = form.get("file");
  if (!z.uuid().safeParse(id).success || !(file instanceof File) || file.size === 0) return { error: "Choose a file." };
  if (file.size > 4 * 1024 * 1024) return { error: "Files must be 4 MB or smaller." };
  const bytes = new Uint8Array(await file.arrayBuffer());
  const kind = sniffPaper(bytes);
  if (!kind) return { error: "Use a PDF or a photo (JPG, PNG, WebP)." };

  const { data: record } = await supabase.from("agreements").select("id").eq("id", id).maybeSingle();
  if (!record) return { error: "That record isn’t available to you." };

  const path = `${id}/${crypto.randomUUID()}.${kind.ext}`;
  const stored = await supabase.storage.from("agreements").upload(path, bytes, { contentType: kind.type });
  if (stored.error) return { error: "Upload failed. Check that 008-legal.sql has been run." };

  const { data, error } = await supabase
    .from("agreements")
    .update({ file_path: path, file_name: file.name.slice(0, 160) })
    .eq("id", id)
    .select("id");
  if (error || !data?.length) return { error: "Uploaded, but couldn’t attach it." };
  revalidatePath("/admin", "layout");
  return {};
}
