import { redirect } from "next/navigation";
import type { NextRequest } from "next/server";
import { z } from "zod";
import { requireArea } from "@/lib/admin/auth";

/** Opens an expense receipt through a link that works for one minute. */
export async function GET(_request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { supabase } = await requireArea("money");
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) return new Response("Not found", { status: 404 });

  const { data } = await supabase.from("finance_entries").select("receipt_path").eq("id", id).maybeSingle();
  if (!data?.receipt_path) return new Response("Not found", { status: 404 });
  const signed = await supabase.storage.from("receipts").createSignedUrl(data.receipt_path, 60);
  if (signed.error) return new Response("Couldn’t open the receipt", { status: 502 });
  redirect(signed.data.signedUrl);
}
