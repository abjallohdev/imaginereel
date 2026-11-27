import "server-only";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { cache } from "react";
import { supabaseConfig } from "./config";
import { allows, toRole, type Area, type Need, type Role } from "./permissions";
import { sessionClient } from "./supabase";

export type { Role };

/**
 * The gate for every dashboard page, action and download. getUser() verifies the token with
 * Supabase; the admins table says whether that account may see anything, and as what.
 * cache() lets the layout and the page share one check per request.
 */
export const requireMember = cache(async () => {
  // Per request only: never prerendered or prefetched (Supabase reads the clock).
  await connection();
  // Not connected yet: the login route's layout explains what to do.
  if (!supabaseConfig()) redirect("/admin/login");

  const supabase = await sessionClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/admin/login");

  // "*" so this also works before 003-studio.sql adds the role column.
  const { data } = await supabase.from("admins").select("*").eq("user_id", user.id).maybeSingle();
  if (!data) redirect("/admin/login?denied=1");
  // No role column at all means the very first setup, where everyone listed is an admin.
  const role: Role = data.role === undefined ? "super_admin" : toRole(data.role);

  return { supabase, user, role, can: (need: Need) => allows(role, need) };
});

/** For one part of the studio's work. Anyone else is sent to Today. */
export async function requireArea(area: Area) {
  const member = await requireMember();
  if (!member.can(area)) redirect("/admin");
  return member;
}

/** Staff accounts, the activity log, rooms, the crew list and deleting records. */
export const requireAdmin = cache(async () => {
  const member = await requireMember();
  if (!member.can("admin")) redirect("/admin");
  return member;
});
