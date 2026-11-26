import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { readAll } from "@/lib/studio/data";
import type { Client, FinanceEntry, Project } from "@/lib/studio/types";
import type { Settings } from "./types";

/** What the editor needs: choices, and the studio's billing defaults. */
export async function editorData(supabase: SupabaseClient) {
  const [clients, projects, finance, settings] = await Promise.all([
    readAll<Client>(supabase, "clients", "name"),
    readAll<Project>(supabase, "projects", "name"),
    readAll<FinanceEntry>(supabase, "finance_entries", "entry_date", (q) => q.eq("kind", "agreed")),
    supabase.from("billing_settings").select("*").maybeSingle(),
  ]);
  return {
    failed: Boolean(settings.error) || clients.failed || !settings.data,
    settings: settings.data as Settings,
    clients: clients.rows.map((c) => ({ value: c.id, label: c.name })),
    projects: projects.rows.map((p) => ({ value: p.id, label: p.name, clientId: p.client_id })),
    alreadyAgreed: finance.rows.flatMap((e) => (e.project_id && !e.invoice_id ? [e.project_id] : [])),
  };
}
