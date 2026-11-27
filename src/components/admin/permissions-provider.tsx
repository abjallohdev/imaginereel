"use client";

import { createContext, useCallback, useContext, type ReactNode } from "react";
import { allows, type Need, type Role } from "@/lib/admin/permissions";

const RoleContext = createContext<Role>("viewer");

export function PermissionsProvider({ role, children }: { role: Role; children: ReactNode }) {
  return <RoleContext value={role}>{children}</RoleContext>;
}

/**
 * Hides controls the signed-in person can't use. Tidiness only: every action checks the role
 * again on the server, and the database after that.
 */
export function useCan() {
  const role = useContext(RoleContext);
  return useCallback((need: Need) => allows(role, need), [role]);
}
