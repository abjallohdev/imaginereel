import "server-only";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { cache } from "react";
import { supabaseConfig } from "./config";
import { sessionClient } from "./supabase";

/**
 * The gate for every admin page, action and download. getUser() verifies the token with
 * Supabase; the admins table says whether that account may see anything.
 * cache() lets the layout and the page share one check per request.
 */
export const requireAdmin = cache(async () => {
  // Per request only: never prerendered or prefetched (Supabase reads the clock).
  await connection();
  // Not connected yet: the login route's layout explains what to do.
  if (!supabaseConfig()) redirect("/admin/login");

  const supabase = await sessionClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/admin/login");

  const { data } = await supabase.from("admins").select("user_id").eq("user_id", user.id).maybeSingle();
  if (!data) redirect("/admin/login?denied=1");

  return { supabase, user };
});
