"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireAdmin } from "@/lib/admin/auth";
import {
  documentSchema,
  paymentSchema,
  payoutSchema,
  rateSchema,
  settingsSchema,
  type DocumentValues,
  type PaymentValues,
  type PayoutValues,
  type RateValues,
  type SettingsValues,
} from "./schemas";
import type { Doc, Kind } from "./types";

type Result = { error?: string; id?: string };

const bad = { error: "Please check the highlighted fields." };
const isId = (value: string) => z.uuid().safeParse(value).success;

/** The database's own rules raise readable sentences (code P0001); show those as they are. */
function explain(error: { code?: string; message?: string } | null, fallback: string): Result {
  if (error?.code === "P0001" && error.message) return { error: error.message };
  if (error?.code === "23505") return { error: "That has already been done." };
  return { error: fallback };
}

const done = (id?: string): Result => {
  revalidatePath("/admin", "layout");
  return { id };
};

/* ---------- quotes and invoices ---------- */

export async function saveDocument(id: string | null, kind: Kind, values: DocumentValues, issue: boolean): Promise<Result> {
  const { supabase } = await requireAdmin();
  const parsed = documentSchema.safeParse(values);
  if (!parsed.success || (id !== null && !isId(id)) || !["quote", "invoice"].includes(kind)) return bad;
  const v = parsed.data;
  const row = {
    ...v,
    project_id: v.project_id || null,
    notes: v.notes || null,
    tax_rate: Number(v.tax_rate),
    items: v.items.map((i) => ({ description: i.description, quantity: Number(i.quantity), price: Number(i.price) })),
  };

  const saved = id
    ? await supabase.from("documents").update(row).eq("id", id).eq("status", "draft").select("id")
    : await supabase.from("documents").insert({ ...row, kind }).select("id");
  if (saved.error || !saved.data?.length) return explain(saved.error, "Couldn’t save the draft.");
  const docId = saved.data[0].id as string;

  if (issue) {
    const { error } = await supabase.from("documents").update({ status: "sent" }).eq("id", docId).select("id");
    if (error) {
      revalidatePath("/admin", "layout");
      return { ...explain(error, "Saved as a draft, but it couldn’t be issued."), id: docId };
    }
    // A quote going out moves a brand-new job along the pipeline.
    if (kind === "quote" && row.project_id) {
      await supabase.from("projects").update({ stage: "quote" }).eq("id", row.project_id).eq("stage", "lead");
    }
  }
  return done(docId);
}

export async function decideQuote(id: string, status: "accepted" | "declined"): Promise<Result> {
  const { supabase } = await requireAdmin();
  if (!isId(id) || !["accepted", "declined"].includes(status)) return bad;
  const { data, error } = await supabase.from("documents").update({ status }).eq("id", id).select("project_id");
  if (error || !data?.length) return explain(error, "Couldn’t update the quote.");
  const project = data[0].project_id as string | null;
  if (status === "accepted" && project) {
    await supabase.from("projects").update({ stage: "booked" }).eq("id", project).in("stage", ["lead", "quote"]);
  }
  return done(id);
}

export async function invoiceFromQuote(id: string): Promise<Result> {
  const { supabase } = await requireAdmin();
  if (!isId(id)) return bad;
  const { data } = await supabase.from("documents").select("*").eq("id", id).maybeSingle();
  const quote = data as Doc | null;
  if (!quote || quote.kind !== "quote" || quote.status !== "accepted") return { error: "Accept the quote first." };

  const { data: settings } = await supabase.from("billing_settings").select("due_days").maybeSingle();
  const today = new Date();
  const due = new Date(today.getTime() + Number(settings?.due_days ?? 14) * 86_400_000);
  const { data: created, error } = await supabase
    .from("documents")
    .insert({
      kind: "invoice",
      quote_id: quote.id,
      client_id: quote.client_id,
      project_id: quote.project_id,
      currency: quote.currency,
      items: quote.items,
      tax_rate: quote.tax_rate,
      tax_name: quote.tax_name,
      notes: quote.notes,
      issue_date: today.toISOString().slice(0, 10),
      due_date: due.toISOString().slice(0, 10),
    })
    .select("id");
  if (error || !created?.length) {
    return error?.code === "23505" ? { error: "This quote already has an invoice." } : explain(error, "Couldn’t create it.");
  }
  return done(created[0].id as string);
}

export async function voidInvoice(id: string): Promise<Result> {
  const { supabase } = await requireAdmin();
  if (!isId(id)) return bad;
  const { data, error } = await supabase.from("documents").update({ status: "void" }).eq("id", id).select("id");
  if (error || !data?.length) return explain(error, "Couldn’t void it.");
  return done(id);
}

export async function deleteDraft(id: string): Promise<Result> {
  const { supabase } = await requireAdmin();
  if (!isId(id)) return bad;
  const { data, error } = await supabase.from("documents").delete().eq("id", id).eq("status", "draft").select("id");
  if (error || !data?.length) return explain(error, "Couldn’t delete it.");
  return done();
}

export async function recordPayment(invoiceId: string, values: PaymentValues): Promise<Result> {
  const { supabase } = await requireAdmin();
  const parsed = paymentSchema.safeParse(values);
  if (!parsed.success || !isId(invoiceId)) return bad;
  const { data: doc } = await supabase.from("documents").select("currency,number").eq("id", invoiceId).maybeSingle();
  if (!doc) return { error: "That invoice no longer exists." };

  const { data, error } = await supabase
    .from("finance_entries")
    .insert({
      kind: "income",
      amount: Number(parsed.data.amount),
      currency: doc.currency,
      entry_date: parsed.data.entry_date,
      method: parsed.data.method,
      category: "Invoice payment",
      description: doc.number,
      invoice_id: invoiceId,
    })
    .select("id");
  if (error || !data?.length) return explain(error, "Couldn’t record the payment.");
  return done(data[0].id as string);
}

/* ---------- settings, rates, payouts ---------- */

export async function saveBillingSettings(values: SettingsValues): Promise<Result> {
  const { supabase } = await requireAdmin();
  const parsed = settingsSchema.safeParse(values);
  if (!parsed.success) return bad;
  const v = parsed.data;
  const { data, error } = await supabase
    .from("billing_settings")
    .update({ ...v, tax_rate: Number(v.tax_rate), due_days: Number(v.due_days) })
    .eq("id", true)
    .select("business_name");
  if (error || !data?.length) return explain(error, "Couldn’t save.");
  return done();
}

export async function saveRate(crewId: string, values: RateValues): Promise<Result> {
  const { supabase } = await requireAdmin();
  const parsed = rateSchema.safeParse(values);
  if (!parsed.success || !isId(crewId)) return bad;
  const { error } = await supabase
    .from("crew_rates")
    .upsert({ crew_id: crewId, ...parsed.data, rate: Number(parsed.data.rate) });
  if (error) return explain(error, "Couldn’t save the rate.");
  return done();
}

export async function createPayout(values: PayoutValues, allocationId: string | null): Promise<Result> {
  const { supabase } = await requireAdmin();
  const parsed = payoutSchema.safeParse(values);
  if (!parsed.success || (allocationId !== null && !isId(allocationId))) return bad;
  const v = parsed.data;
  const { data, error } = await supabase
    .from("crew_payouts")
    .insert({ ...v, project_id: v.project_id || null, amount: Number(v.amount), allocation_id: allocationId })
    .select("id");
  if (error || !data?.length) {
    return error?.code === "23505" ? { error: "That assignment already has a payout." } : explain(error, "Couldn’t add it.");
  }
  return done(data[0].id as string);
}

export async function setPayout(
  id: string,
  change: { status: "paid"; paid_on: string; method: string } | { status: "pending" },
): Promise<Result> {
  const { supabase } = await requireAdmin();
  const schema = z.discriminatedUnion("status", [
    z.object({ status: z.literal("paid"), paid_on: z.iso.date(), method: z.string().max(40) }),
    z.object({ status: z.literal("pending") }),
  ]);
  const parsed = schema.safeParse(change);
  if (!parsed.success || !isId(id)) return bad;
  const { data, error } = await supabase.from("crew_payouts").update(parsed.data).eq("id", id).select("id");
  if (error || !data?.length) return explain(error, "Couldn’t update the payout.");
  return done(id);
}

export async function deletePayout(id: string): Promise<Result> {
  const { supabase } = await requireAdmin();
  if (!isId(id)) return bad;
  const { data, error } = await supabase.from("crew_payouts").delete().eq("id", id).select("id");
  if (error || !data?.length) return explain(error, "Couldn’t delete it.");
  return done();
}

/* ---------- expense receipts ---------- */

/** Trust the bytes, not the name: images or a real PDF only. */
function sniff(bytes: Uint8Array) {
  const ascii = (from: number, to: number) => String.fromCharCode(...bytes.subarray(from, to));
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return { ext: "jpg", type: "image/jpeg" };
  if (bytes[0] === 0x89 && ascii(1, 4) === "PNG") return { ext: "png", type: "image/png" };
  if (ascii(0, 4) === "RIFF" && ascii(8, 12) === "WEBP") return { ext: "webp", type: "image/webp" };
  if (ascii(0, 5) === "%PDF-") return { ext: "pdf", type: "application/pdf" };
  return null;
}

export async function uploadReceipt(entryId: string, form: FormData): Promise<Result> {
  const { supabase } = await requireAdmin();
  const file = form.get("file");
  if (!isId(entryId) || !(file instanceof File) || file.size === 0) return { error: "Choose a file." };
  if (file.size > 4 * 1024 * 1024) return { error: "Receipts must be 4 MB or smaller." };
  const bytes = new Uint8Array(await file.arrayBuffer());
  const kind = sniff(bytes);
  if (!kind) return { error: "Use a photo (JPG, PNG, WebP) or a PDF." };

  const path = `${entryId}/${crypto.randomUUID()}.${kind.ext}`;
  const stored = await supabase.storage.from("receipts").upload(path, bytes, { contentType: kind.type });
  if (stored.error) return { error: "Upload failed. Check that 006-billing.sql has been run." };
  const { data, error } = await supabase.from("finance_entries").update({ receipt_path: path }).eq("id", entryId).select("id");
  if (error || !data?.length) return explain(error, "Uploaded, but couldn’t attach it.");
  return done(entryId);
}
