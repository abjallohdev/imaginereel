import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { allows, type Role } from "@/lib/admin/permissions";
import { readAll } from "./data";
import { AGREEMENT_TYPES, ON_SET_TYPES } from "./legal";
import type { Client, Crew, Project } from "./types";

/** Choices for the document dialog. Staff are only offered the on-set kinds. */
export async function agreementOptions(supabase: SupabaseClient, role: Role) {
  const [clients, crew, projects] = await Promise.all([
    readAll<Client>(supabase, "clients", "name"),
    readAll<Crew>(supabase, "crew", "name"),
    readAll<Project>(supabase, "projects", "name"),
  ]);
  return {
    clients: clients.rows,
    crew: crew.rows,
    projects: projects.rows,
    options: {
      type: allows(role, "admin") ? AGREEMENT_TYPES : AGREEMENT_TYPES.filter((t) => ON_SET_TYPES.includes(t.value)),
      client_id: clients.rows.map((c) => ({ value: c.id, label: c.name })),
      crew_id: crew.rows.map((c) => ({ value: c.id, label: c.name })),
      project_id: projects.rows.map((p) => ({ value: p.id, label: p.name })),
    },
  };
}
