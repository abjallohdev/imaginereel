import "server-only";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { cache } from "react";
import { supabaseConfig } from "./config";
import { sessionClient } from "./supabase";

export type Role = "admin" | "staff";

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
  const role: Role = data.role === "staff" ? "staff" : "admin";

  return { supabase, user, role };
});

/** Enquiries, website content, money and accounts: admins only. Staff are sent to Today. */
export const requireAdmin = cache(async () => {
  const member = await requireMember();
  if (member.role !== "admin") redirect("/admin");
  return member;
});
