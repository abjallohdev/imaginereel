"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requireAdmin, requireArea } from "./auth";
import { supabaseConfig } from "./config";
import { leadUpdateSchema, loginSchema, type LeadUpdate, type LoginValues } from "./schemas";
import { sessionClient } from "./supabase";

type Result = { error?: string };

export async function signIn(values: LoginValues): Promise<Result> {
  const parsed = loginSchema.safeParse(values);
  if (!parsed.success || !supabaseConfig()) return { error: "Sign-in failed." };

  const supabase = await sessionClient();
  const { error } = await supabase.auth.signInWithPassword(parsed.data);
  // One message for every failure, so the form never reveals which accounts exist.
  if (error) return { error: "That email and password didn’t work." };
  return {};
}

export async function signOut() {
  const supabase = await sessionClient();
  await supabase.auth.signOut();
}

export async function updateLead(id: string, values: LeadUpdate): Promise<Result> {
  const { supabase } = await requireArea("leads");
  const parsed = leadUpdateSchema.safeParse(values);
  if (!z.uuid().safeParse(id).success || !parsed.success) return { error: "Invalid input." };

  const { data, error } = await supabase.from("leads").update(parsed.data).eq("id", id).select("id");
  if (error || !data?.length) return { error: "Couldn’t save. Please try again." };
  revalidatePath("/admin", "layout");
  return {};
}

export async function deleteLead(id: string): Promise<Result> {
  const { supabase } = await requireAdmin();
  if (!z.uuid().safeParse(id).success) return { error: "Invalid input." };

  const { data, error } = await supabase.from("leads").delete().eq("id", id).select("id");
  if (error || !data?.length) return { error: "Couldn’t delete. Please try again." };
  revalidatePath("/admin", "layout");
  redirect("/admin/enquiries");
}

/**
 * Turns an enquiry into a client record (reusing one with the same email) and, if asked,
 * opens a project for them at the Lead stage.
 */
export async function convertLead(id: string, withProject: boolean): Promise<Result & { clientId?: string }> {
  const { supabase } = await requireArea("leads");
  if (!z.uuid().safeParse(id).success) return { error: "Invalid input." };

  const { data: lead } = await supabase.from("leads").select("*").eq("id", id).maybeSingle();
  if (!lead) return { error: "That enquiry no longer exists." };
  if (lead.client_id) return { clientId: lead.client_id };

  let clientId: string | undefined;
  if (lead.email) {
    // ilike with no wildcards is a case-insensitive "equals".
    const exact = String(lead.email).replace(/[\\%_*]/g, "\\$&");
    const { data } = await supabase.from("clients").select("id").ilike("email", exact).limit(1);
    clientId = data?.[0]?.id;
  }
  if (!clientId) {
    const { data, error } = await supabase
      .from("clients")
      .insert({
        name: lead.name,
        email: lead.email || null,
        phone: lead.phone || null,
        source: /facebook|instagram|tiktok|social|twitter|linkedin|youtube/i.test(lead.utm_source) ? "social_media" : "website",
      })
      .select("id");
    if (error || !data?.length) return { error: "Couldn’t create the client. Check that 005-crm.sql has been run." };
    clientId = data[0].id as string;
  }

  if (withProject) {
    // The chosen service tells us the kind of work, if it is still on the list.
    const { data: asked } = lead.service
      ? await supabase.from("services").select("category").eq("name", lead.service).limit(1)
      : { data: null };
    const { error } = await supabase.from("projects").insert({
      name: `${lead.service || lead.enquiry || "Enquiry"} – ${lead.name}`.slice(0, 120),
      client_id: clientId,
      stage: "lead",
      service: asked?.[0]?.category ?? null,
      start_date: lead.preferred_date ?? null,
      description:
        [lead.message, lead.budget && `Estimated budget: ${lead.budget}`].filter(Boolean).join("\n\n").slice(0, 2000) ||
        null,
    });
    if (error) return { error: "The client was saved, but the project couldn’t be created." };
  }

  const { error } = await supabase.from("leads").update({ client_id: clientId }).eq("id", id);
  if (error) return { error: "The client was saved, but the enquiry couldn’t be linked." };
  revalidatePath("/admin", "layout");
  return { clientId };
}
