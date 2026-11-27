"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireArea } from "@/lib/admin/auth";
import { sniffPaper } from "@/lib/admin/upload";
import { WORK_STAGES } from "./pipeline";

type Result = { error?: string };

const fields = z.object({
  projectId: z.uuid(),
  title: z.string().trim().max(160),
  stage: z.string().refine((v) => v === "" || WORK_STAGES.some((s) => s.value === v)),
});

/** Add a document or picture to a project. The database checks who may. */
export async function uploadProjectFile(form: FormData): Promise<Result> {
  const { supabase } = await requireArea("work");
  const parsed = fields.safeParse({
    projectId: form.get("projectId"),
    title: form.get("title") ?? "",
    stage: form.get("stage") ?? "",
  });
  const file = form.get("file");
  if (!parsed.success || !(file instanceof File) || file.size === 0) return { error: "Choose a file." };
  if (file.size > 4 * 1024 * 1024) return { error: "Files must be 4 MB or smaller. Add a link instead." };
  const bytes = new Uint8Array(await file.arrayBuffer());
  const kind = sniffPaper(bytes);
  if (!kind) return { error: "Use a PDF or a photo (JPG, PNG, WebP). For anything else, add a link." };

  const { projectId, title, stage } = parsed.data;
  const path = `${projectId}/${crypto.randomUUID()}.${kind.ext}`;
  const stored = await supabase.storage.from("project-files").upload(path, bytes, { contentType: kind.type });
  if (stored.error) return { error: "Upload failed. Check that 010-production.sql has been run." };

  const { data, error } = await supabase
    .from("project_files")
    .insert({
      project_id: projectId,
      title: title || file.name.slice(0, 160),
      stage: stage || null,
      file_path: path,
      file_name: file.name.slice(0, 160),
    })
    .select("id");
  if (error || !data?.length) return { error: "Uploaded, but couldn’t attach it." };
  revalidatePath("/admin", "layout");
  return {};
}

/** Remove a file or link. Staff may only remove their own; the stored file goes with it. */
export async function removeProjectFile(id: string): Promise<Result> {
  const { supabase, user, can } = await requireArea("work");
  if (!z.uuid().safeParse(id).success) return { error: "Invalid input." };
  const { data: row } = await supabase.from("project_files").select("file_path,uploaded_by").eq("id", id).maybeSingle();
  if (!row || (!can("admin") && row.uploaded_by !== user.id)) return { error: "Only an admin can remove that." };

  // The file first: the right to remove it is judged from the record.
  if (row.file_path) await supabase.storage.from("project-files").remove([row.file_path]);
  const { data, error } = await supabase.from("project_files").delete().eq("id", id).select("id");
  if (error || !data?.length) return { error: "Couldn’t remove it." };
  revalidatePath("/admin", "layout");
  return {};
}
