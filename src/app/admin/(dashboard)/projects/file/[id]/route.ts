import { redirect } from "next/navigation";
import type { NextRequest } from "next/server";
import { z } from "zod";
import { requireMember } from "@/lib/admin/auth";

/** Opens a project file through a link that works for one minute. */
export async function GET(_request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { supabase } = await requireMember();
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) return new Response("Not found", { status: 404 });

  const { data } = await supabase.from("project_files").select("file_path").eq("id", id).maybeSingle();
  if (!data?.file_path) return new Response("Not found", { status: 404 });
  const signed = await supabase.storage.from("project-files").createSignedUrl(data.file_path, 60);
  if (signed.error) return new Response("Couldn’t open the file", { status: 502 });
  redirect(signed.data.signedUrl);
}
