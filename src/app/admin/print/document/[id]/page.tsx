import { notFound } from "next/navigation";
import { Suspense } from "react";
import { z } from "zod";
import { Paper } from "@/components/billing/paper";
import { requireArea } from "@/lib/admin/auth";
import { docTitle, type Doc } from "@/lib/billing/types";
import { dayMonth } from "@/lib/studio/dates";
import { money } from "@/lib/studio/money";

type Params = Promise<{ id: string }>;

async function Print({ params }: { params: Params }) {
  const { supabase } = await requireArea("money");
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();
  const { data } = await supabase.from("documents").select("*").eq("id", id).maybeSingle();
  const doc = data as Doc | null;
  // Drafts have no number or business details: there is nothing proper to print.
  if (!doc || !doc.business || !doc.billed_to) notFound();
  const { business: from, billed_to: to } = doc;
  const title = docTitle(doc.kind);

  return (
    <Paper back={`/admin/billing/${doc.id}`} backLabel={`${title} ${doc.number}`}>
      {/* The browser uses this as the PDF's file name. */}
      <title>{`${title} ${doc.number}`}</title>
      <header className="flex flex-wrap items-start justify-between gap-6 border-b-2 border-neutral-900 pb-6">
        <div>
          <p className="text-lg font-bold">{from.business_name}</p>
          <p className="whitespace-pre-line text-neutral-600">{from.address}</p>
          <p className="text-neutral-600">{[from.phone, from.email].filter(Boolean).join(" · ")}</p>
        </div>
        <div className="text-right">
          <h1 className="text-3xl font-bold uppercase">{title}</h1>
          <p className="font-medium">{doc.number}</p>
          <p className="text-neutral-600">Date: {dayMonth(doc.issue_date)}</p>
          <p className="text-neutral-600">{doc.kind === "quote" ? "Valid until" : "Due"}: {dayMonth(doc.due_date)}</p>
          {doc.status === "void" ? <p className="text-2xl font-bold text-red-700">VOID</p> : null}
        </div>
      </header>

      <section className="py-6">
        <p className="text-xs font-semibold text-neutral-500 uppercase">{doc.kind === "quote" ? "Prepared for" : "Billed to"}</p>
        <p className="font-medium">{to.name}</p>
        <p className="text-neutral-600">{[to.contact_person, to.phone, to.email].filter(Boolean).join(" · ")}</p>
      </section>

      <table className="w-full border-collapse">
        <thead>
          <tr className="border-b border-neutral-400 text-left text-xs text-neutral-500 uppercase">
            <th className="py-2 font-semibold">Description</th>
            <th className="py-2 pl-3 text-right font-semibold">Qty</th>
            <th className="py-2 pl-3 text-right font-semibold">Price</th>
            <th className="py-2 pl-3 text-right font-semibold">Amount</th>
          </tr>
        </thead>
        <tbody>
          {doc.items.map((item, i) => (
            <tr key={i} className="border-b border-neutral-200 align-top">
              <td className="py-2 break-words">{item.description}</td>
              <td className="py-2 pl-3 text-right tabular-nums">{item.quantity}</td>
              <td className="py-2 pl-3 text-right tabular-nums">{money(Number(item.price), doc.currency)}</td>
              <td className="py-2 pl-3 text-right tabular-nums">{money(Math.round(item.quantity * item.price * 100) / 100, doc.currency)}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <dl className="mt-4 ml-auto grid max-w-xs gap-1 tabular-nums">
        {Number(doc.tax) ? (
          <>
            <div className="flex justify-between"><dt>Subtotal</dt><dd>{money(Number(doc.subtotal), doc.currency)}</dd></div>
            <div className="flex justify-between"><dt>{doc.tax_name || "Tax"} ({Number(doc.tax_rate)}%)</dt><dd>{money(Number(doc.tax), doc.currency)}</dd></div>
          </>
        ) : null}
        <div className="flex justify-between border-t-2 border-neutral-900 pt-1 text-lg font-bold">
          <dt>Total</dt>
          <dd>{money(Number(doc.total), doc.currency)}</dd>
        </div>
      </dl>

      <footer className="mt-8 grid gap-4 text-neutral-700">
        {doc.notes ? <p className="whitespace-pre-line">{doc.notes}</p> : null}
        {doc.kind === "invoice" && from.payment_instructions ? (
          <div>
            <p className="text-xs font-semibold text-neutral-500 uppercase">How to pay</p>
            <p className="whitespace-pre-line">{from.payment_instructions}</p>
          </div>
        ) : null}
        {from.terms ? <p className="text-xs whitespace-pre-line text-neutral-500">{from.terms}</p> : null}
      </footer>
    </Paper>
  );
}

export default function PrintDocumentPage({ params }: { params: Params }) {
  return (
    <Suspense>
      <Print params={params} />
    </Suspense>
  );
}
