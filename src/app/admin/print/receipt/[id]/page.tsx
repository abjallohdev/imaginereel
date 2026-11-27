import { notFound } from "next/navigation";
import { Suspense } from "react";
import { z } from "zod";
import { Paper } from "@/components/billing/paper";
import { requireArea } from "@/lib/admin/auth";
import type { Doc, Settings } from "@/lib/billing/types";
import { dayMonth } from "@/lib/studio/dates";
import { money } from "@/lib/studio/money";
import type { FinanceEntry } from "@/lib/studio/types";

type Params = Promise<{ id: string }>;

async function Print({ params }: { params: Params }) {
  const { supabase } = await requireArea("money");
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();
  const { data } = await supabase.from("finance_entries").select("*").eq("id", id).maybeSingle();
  const payment = data as FinanceEntry | null;
  if (!payment || payment.kind !== "income" || !payment.receipt_number) notFound();

  const invoice = payment.invoice_id
    ? ((await supabase.from("documents").select("*").eq("id", payment.invoice_id).maybeSingle()).data as Doc | null)
    : null;
  const settings = (await supabase.from("billing_settings").select("*").maybeSingle()).data as Settings | null;
  const from = invoice?.business ?? settings;
  if (!from) notFound();

  return (
    <Paper back={invoice ? `/admin/billing/${invoice.id}` : "/admin/finance"} backLabel={invoice ? `Invoice ${invoice.number}` : "Finance"}>
      <title>{`Receipt ${payment.receipt_number}`}</title>
      <header className="flex flex-wrap items-start justify-between gap-6 border-b-2 border-neutral-900 pb-6">
        <div>
          <p className="text-lg font-bold">{from.business_name}</p>
          <p className="whitespace-pre-line text-neutral-600">{from.address}</p>
          <p className="text-neutral-600">{[from.phone, from.email].filter(Boolean).join(" · ")}</p>
        </div>
        <div className="text-right">
          <h1 className="text-3xl font-bold uppercase">Receipt</h1>
          <p className="font-medium">{payment.receipt_number}</p>
          <p className="text-neutral-600">{dayMonth(payment.entry_date)}</p>
        </div>
      </header>
      <dl className="grid gap-4 py-8">
        <div>
          <dt className="text-xs font-semibold text-neutral-500 uppercase">Received from</dt>
          <dd className="font-medium">{invoice?.billed_to?.name ?? "—"}</dd>
        </div>
        <div>
          <dt className="text-xs font-semibold text-neutral-500 uppercase">For</dt>
          <dd>{invoice ? `Invoice ${invoice.number}` : payment.description || payment.category || "Studio services"}</dd>
        </div>
        <div>
          <dt className="text-xs font-semibold text-neutral-500 uppercase">Paid by</dt>
          <dd>{payment.method || "—"}</dd>
        </div>
        <div className="border-t-2 border-neutral-900 pt-3">
          <dt className="text-xs font-semibold text-neutral-500 uppercase">Amount received</dt>
          <dd className="text-3xl font-bold tabular-nums">{money(Number(payment.amount), payment.currency)}</dd>
        </div>
      </dl>
      <p className="text-neutral-600">With thanks.</p>
    </Paper>
  );
}

export default function PrintReceiptPage({ params }: { params: Params }) {
  return (
    <Suspense>
      <Print params={params} />
    </Suspense>
  );
}
