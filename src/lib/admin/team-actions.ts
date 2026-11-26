"use server";

import { createClient } from "@supabase/supabase-js";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireAdmin, requireMember } from "./auth";
import { supabaseConfig } from "./config";
import { teamClient, temporaryPassword } from "./team";
import { memberSchema, passwordSchema, ROLES, type MemberValues, type PasswordValues } from "./team-schemas";

type Result = { error?: string; password?: string };

/**
 * You can't change or remove your own account here, so the admin doing the work always remains:
 * the studio can never be left without one.
 */
async function otherMember(id: string) {
  const { user } = await requireAdmin();
  if (!z.uuid().safeParse(id).success) return { error: "Invalid input." };
  if (id === user.id) return { error: "You can’t do this to your own account." };
  const supabase = teamClient();
  // Only accounts that belong to the dashboard can be touched.
  const { data } = await supabase.from("admins").select("user_id").eq("user_id", id).maybeSingle();
  return data ? { supabase } : { error: "That person isn’t on the team." };
}

export async function addMember(values: MemberValues): Promise<Result> {
  await requireAdmin();
  const parsed = memberSchema.safeParse(values);
  if (!parsed.success) return { error: "Please check the highlighted fields." };
  const { name, email, role } = parsed.data;

  const supabase = teamClient();
  const password = temporaryPassword();
  const { data, error } = await supabase.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    user_metadata: { full_name: name },
  });
  // Never attach a role to an account that already existed: someone else may hold its password.
  if (error || !data.user) {
    return {
      error: /already|registered|exists/i.test(error?.message ?? "")
        ? "An account with that email already exists."
        : "Couldn’t create the account.",
    };
  }

  const { error: roleError } = await supabase.from("admins").insert({ user_id: data.user.id, role });
  if (roleError) {
    await supabase.auth.admin.deleteUser(data.user.id);
    return { error: "Couldn’t set their role, so no account was created." };
  }
  revalidatePath("/admin/team");
  return { password };
}

export async function changeRole(id: string, role: (typeof ROLES)[number]): Promise<Result> {
  const target = await otherMember(id);
  if (!target.supabase) return { error: target.error };
  if (!ROLES.includes(role)) return { error: "Invalid role." };

  const { error } = await target.supabase.from("admins").update({ role }).eq("user_id", id);
  if (error) return { error: "Couldn’t change the role." };
  revalidatePath("/admin/team");
  return {};
}

export async function resetPassword(id: string): Promise<Result> {
  const target = await otherMember(id);
  if (!target.supabase) return { error: target.error };

  const password = temporaryPassword();
  const { error } = await target.supabase.auth.admin.updateUserById(id, { password });
  if (error) return { error: "Couldn’t reset the password." };
  return { password };
}

export async function removeMember(id: string): Promise<Result> {
  const target = await otherMember(id);
  if (!target.supabase) return { error: target.error };

  // Deleting the account removes its access row too; every request checks that row.
  const { error } = await target.supabase.auth.admin.deleteUser(id);
  if (error) return { error: "Couldn’t remove them." };
  revalidatePath("/admin/team");
  return {};
}

export async function changeOwnPassword(values: PasswordValues): Promise<Result> {
  const { supabase, user } = await requireMember();
  const parsed = passwordSchema.safeParse(values);
  const config = supabaseConfig();
  if (!parsed.success || !config || !user.email) return { error: "Please check the highlighted fields." };

  // Prove they know the current one, on a throwaway client that leaves this session alone.
  const check = createClient(config.url, config.publishableKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { error: wrong } = await check.auth.signInWithPassword({ email: user.email, password: parsed.data.current });
  if (wrong) return { error: "Your current password isn’t right." };

  const { error } = await supabase.auth.updateUser({ password: parsed.data.next });
  if (error) return { error: error.message.includes("weak") ? "That password is too weak." : "Couldn’t change it." };
  return {};
}
