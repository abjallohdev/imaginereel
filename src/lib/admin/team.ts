import "server-only";
import { randomInt } from "node:crypto";
import { isAdminRole, ROLES, toRole, type Role } from "./permissions";
import { serviceClient } from "./supabase";

export type Member = {
  id: string;
  email: string;
  name: string;
  role: Role;
  lastSignIn: string | null;
};

/**
 * Everything here uses the secret key, which ignores row-level security. Only call it after
 * requireAdmin() has passed.
 */
export function teamClient() {
  const client = serviceClient();
  if (!client) throw new Error("Supabase is not configured");
  return client;
}

export async function listMembers(): Promise<{ members: Member[]; failed: boolean }> {
  const supabase = teamClient();
  const { data: rows, error } = await supabase.from("admins").select("*");
  if (error) return { members: [], failed: true };

  const users = new Map<string, { email?: string; last_sign_in_at?: string; user_metadata?: Record<string, unknown> }>();
  for (let page = 1; ; page++) {
    const { data, error: listError } = await supabase.auth.admin.listUsers({ page, perPage: 200 });
    if (listError) return { members: [], failed: true };
    data.users.forEach((u) => users.set(u.id, u));
    if (data.users.length < 200) break;
  }

  const members = rows
    .map((row): Member => {
      const user = users.get(row.user_id);
      return {
        id: row.user_id,
        email: user?.email ?? "",
        name: String(user?.user_metadata?.full_name ?? ""),
        role: row.role === undefined ? "super_admin" : toRole(row.role),
        lastSignIn: user?.last_sign_in_at ?? null,
      };
    })
    .sort((a, b) => ROLES.indexOf(a.role) - ROLES.indexOf(b.role) || (a.name || a.email).localeCompare(b.name || b.email));
  return { members, failed: false };
}

/** A strong one-off password, without look-alike characters, to be read out or copied. */
export function temporaryPassword() {
  const alphabet = "abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const block = () => Array.from({ length: 5 }, () => alphabet[randomInt(alphabet.length)]).join("");
  return [block(), block(), block()].join("-");
}

/**
 * Only a Super Admin may create or touch admin-level accounts. Before 011-roles.sql there is no
 * Super Admin yet, so the existing admins keep that power.
 */
export async function isTopLevel(role: Role) {
  if (role === "super_admin") return true;
  if (!isAdminRole(role)) return false;
  const { data, error } = await teamClient().from("admins").select("user_id").eq("role", "super_admin").limit(1);
  return !error && data.length === 0;
}
