import type { Currency } from "@/lib/studio/entities";
import type { FinanceEntry } from "@/lib/studio/types";

export type Kind = "quote" | "invoice";
export type Item = { description: string; quantity: number; price: number };

export type Settings = {
  business_name: string;
  address: string;
  phone: string;
  email: string;
  tax_name: string;
  tax_rate: number | string;
  payment_instructions: string;
  terms: string;
  due_days: number;
};

export type Party = { name: string; contact_person: string | null; email: string | null; phone: string | null };

export type Doc = {
  id: string;
  created_at: string;
  kind: Kind;
  number: string | null;
  status: "draft" | "sent" | "accepted" | "declined" | "void";
  client_id: string;
  project_id: string | null;
  quote_id: string | null;
  issue_date: string;
  due_date: string;
  currency: Currency;
  items: Item[];
  tax_rate: number | string;
  tax_name: string;
  subtotal: number | string;
  tax: number | string;
  total: number | string;
  notes: string | null;
  business: Omit<Settings, "due_days" | "tax_name" | "tax_rate"> | null;
  billed_to: Party | null;
};

export type CrewRate = { crew_id: string; rate: number | string; unit: "day" | "hour"; currency: Currency };
export type Payout = {
  id: string;
  crew_id: string;
  project_id: string | null;
  allocation_id: string | null;
  description: string;
  work_date: string;
  amount: number | string;
  currency: Currency;
  status: "pending" | "paid";
  paid_on: string | null;
  method: string | null;
};

export const METHODS = ["Cash", "Bank transfer", "Mobile money", "Card", "Cheque", "Other"] as const;

/** What a document is doing, including the states that follow from dates and payments. */
export function standing(doc: Doc, payments: FinanceEntry[], today: string) {
  const paidCents = payments
    .filter((p) => p.invoice_id === doc.id && p.kind === "income")
    .reduce((total, p) => total + Math.round(Number(p.amount) * 100), 0);
  const balance = (Math.round(Number(doc.total) * 100) - paidCents) / 100;
  const late = doc.due_date < today;

  let state: string = doc.status;
  if (doc.status === "sent") {
    if (doc.kind === "quote") state = late ? "expired" : "sent";
    else if (balance <= 0) state = "paid";
    else if (late) state = "overdue";
    else if (paidCents > 0) state = "part_paid";
  }
  const owing = doc.kind === "invoice" && doc.status === "sent" ? balance : 0;
  return { state, paid: paidCents / 100, balance: owing };
}

export const docTitle = (kind: Kind) => (kind === "quote" ? "Quote" : "Invoice");
