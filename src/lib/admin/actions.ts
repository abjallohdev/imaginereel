"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requireAdmin } from "./auth";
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
  const { supabase } = await requireAdmin();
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
