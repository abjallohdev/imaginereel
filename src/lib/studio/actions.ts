"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireAdmin, requireMember } from "@/lib/admin/auth";
import { ENTITIES, entity, schemaFor, toRow, type EntityName, type Values } from "./entities";
import { isStage, type Stage } from "./pipeline";

type Result = { error?: string };

const isEntity = (name: unknown): name is EntityName =>
  typeof name === "string" && Object.hasOwn(ENTITIES, name);

function explain(code: string | undefined, name: EntityName, message?: string) {
  // Rules written in the database (invoices, payouts, payments) explain themselves.
  if (code === "P0001" && message) return message;
  if (code === "23P01") {
    return name === "booking"
      ? "That room is already booked for some of that time."
      : "That person or item is already assigned for some of that time.";
  }
  if (code === "23503") return "Other records still depend on this. Remove or move them first.";
  if (code === "23505") return "That name is already used.";
  return "Couldn’t save. Please try again.";
}

export async function saveRecord(
  name: EntityName,
  id: string | null,
  values: Values,
  /** Set by the page, never typed: which project a task or deliverable belongs to. */
  parent?: { project_id: string },
): Promise<Result> {
  if (!isEntity(name)) return { error: "Unknown record." };
  const def = entity(name);
  const { supabase } = def.adminOnly ? await requireAdmin() : await requireMember();

  const parsed = schemaFor(name).safeParse(values);
  if (!parsed.success || (id !== null && !z.uuid().safeParse(id).success)) {
    return { error: "Please check the highlighted fields." };
  }
  const row: Record<string, unknown> = toRow(name, parsed.data as Values);
  if (name === "task" || name === "deliverable") {
    if (!id) {
      if (!z.uuid().safeParse(parent?.project_id).success) return { error: "No project given." };
      row.project_id = parent!.project_id;
    }
  }

  const query = id ? supabase.from(def.table).update(row).eq("id", id) : supabase.from(def.table).insert(row);
  const { data, error } = await query.select("id");
  if (error || !data?.length) return { error: explain(error?.code, name, error?.message) };

  revalidatePath("/admin", "layout");
  return {};
}

export async function deleteRecord(name: EntityName, id: string): Promise<Result> {
  if (!isEntity(name) || !z.uuid().safeParse(id).success) return { error: "Invalid input." };
  const { supabase } = await requireAdmin();
  const { data, error } = await supabase.from(entity(name).table).delete().eq("id", id).select("id");
  if (error || !data?.length) {
    return { error: error?.code === "23503" || error?.code === "P0001" ? explain(error.code, name, error.message) : "Couldn’t delete." };
  }
  revalidatePath("/admin", "layout");
  return {};
}

/** Drag a project to another stage on the board. */
export async function moveProject(id: string, stage: Stage): Promise<Result> {
  const { supabase } = await requireMember();
  if (!z.uuid().safeParse(id).success || !isStage(stage)) return { error: "Invalid input." };
  const { data, error } = await supabase.from("projects").update({ stage }).eq("id", id).select("id");
  if (error || !data?.length) return { error: "Couldn’t move it." };
  revalidatePath("/admin", "layout");
  return {};
}
