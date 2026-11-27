"use server";

import { revalidatePath, updateTag } from "next/cache";
import { z } from "zod";
import { requireAdmin, requireArea } from "@/lib/admin/auth";
import type { Need } from "@/lib/admin/permissions";
import { storeImage } from "@/lib/admin/upload";
import { SHOWCASE_CACHE_TAG } from "@/lib/current-showcase";
import { ENTITIES, entity, schemaFor, toRow, type EntityName, type Values } from "./entities";
import { isStage, type Stage } from "./pipeline";

type Result = { error?: string };

const isEntity = (name: unknown): name is EntityName =>
  typeof name === "string" && Object.hasOwn(ENTITIES, name);

/** Records the public website shows: saving one refreshes those pages at once. */
const PUBLIC: EntityName[] = ["service", "portfolio", "testimonial"];

function refresh(name: EntityName) {
  if (PUBLIC.includes(name)) updateTag(SHOWCASE_CACHE_TAG);
  revalidatePath("/admin", "layout");
}

const gate = (need: Need) => (need === "admin" ? requireAdmin() : requireArea(need));

function explain(code: string | undefined, name: EntityName, message?: string) {
  // Rules written in the database (invoices, payouts, payments) explain themselves.
  if (code === "P0001" && message) return message;
  if (code === "23P01") {
    return name === "booking"
      ? "That room is already booked for some of that time."
      : "That person or item is already assigned for some of that time.";
  }
  if (code === "23503") return "Other records still depend on this. Remove or move them first.";
  if (code === "23505") return name === "member" ? "That person is already on the team." : "That name is already used.";
  // A column or stage the database doesn't know yet.
  if ((code === "PGRST204" || code === "23514") && (name === "project" || name === "task")) {
    return "Run supabase/010-production.sql in the Supabase SQL editor first.";
  }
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
  const { supabase } = await gate(def.needs);

  const parsed = schemaFor(name).safeParse(values);
  if (!parsed.success || (id !== null && !z.uuid().safeParse(id).success)) {
    return { error: "Please check the highlighted fields." };
  }
  const row: Record<string, unknown> = toRow(name, parsed.data as Values);
  if (name === "task" || name === "deliverable" || name === "member" || name === "projectlink") {
    if (!id) {
      if (!z.uuid().safeParse(parent?.project_id).success) return { error: "No project given." };
      row.project_id = parent!.project_id;
    }
  }

  const query = id ? supabase.from(def.table).update(row).eq("id", id) : supabase.from(def.table).insert(row);
  const { data, error } = await query.select("id");
  if (error || !data?.length) return { error: explain(error?.code, name, error?.message) };

  refresh(name);
  return {};
}

export async function deleteRecord(name: EntityName, id: string): Promise<Result> {
  if (!isEntity(name) || !z.uuid().safeParse(id).success) return { error: "Invalid input." };
  const def = entity(name);
  const { supabase } = await gate(def.deleteWithEdit ? def.needs : "admin");
  const { data, error } = await supabase.from(def.table).delete().eq("id", id).select("id");
  if (error || !data?.length) {
    return { error: error?.code === "23503" || error?.code === "P0001" ? explain(error.code, name, error.message) : "Couldn’t delete." };
  }
  refresh(name);
  return {};
}

/** Drag a project to another stage on the board. */
export async function moveProject(id: string, stage: Stage): Promise<Result> {
  const { supabase } = await requireArea("projects");
  if (!z.uuid().safeParse(id).success || !isStage(stage)) return { error: "Invalid input." };
  const { data, error } = await supabase.from("projects").update({ stage }).eq("id", id).select("id");
  if (error?.code === "23514") return { error: "Run supabase/010-production.sql in the Supabase SQL editor first." };
  if (error || !data?.length) return { error: "Couldn’t move it." };
  revalidatePath("/admin", "layout");
  return {};
}

/** Bring a checked-out item back, opening a repair job if it came back damaged. */
export async function returnItem(loanId: string, note: string, repair: string): Promise<Result> {
  const { supabase } = await requireArea("equipment");
  const parsed = z
    .object({ id: z.uuid(), note: z.string().trim().max(500), repair: z.string().trim().max(500) })
    .safeParse({ id: loanId, note, repair });
  if (!parsed.success) return { error: "Please shorten the notes." };

  const now = new Date();
  const { data, error } = await supabase
    .from("equipment_loans")
    .update({ returned_at: now.toISOString(), return_note: parsed.data.note || null })
    .eq("id", parsed.data.id)
    .is("returned_at", null)
    .select("equipment_id");
  if (error || !data?.length) return { error: error?.message ?? "It has already been checked in." };

  if (parsed.data.repair) {
    const { error: failed } = await supabase.from("maintenance").insert({
      equipment_id: data[0].equipment_id,
      kind: "repair",
      description: parsed.data.repair,
      started_on: now.toISOString().slice(0, 10),
    });
    if (failed) return { error: "Checked in, but the repair job couldn’t be opened." };
  }
  revalidatePath("/admin", "layout");
  return {};
}

/** A cover picture for the portfolio. Staff may add drafts, so they may upload too. */
export async function uploadPortfolioImage(form: FormData) {
  const { supabase } = await requireArea("portfolio");
  return storeImage(supabase, "portfolio-media", form);
}
