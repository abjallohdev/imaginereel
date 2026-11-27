import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Mail, Printer, Receipt } from "lucide-react";
import { z } from "zod";
import { PageHeader } from "@/components/admin/page-header";
import { DeleteDraft, QuoteActions, RecordPayment, VoidInvoice } from "@/components/billing/document-actions";
import { DocumentEditor } from "@/components/billing/document-editor";
import { Empty, Tag, words } from "@/components/studio/bits";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { requireArea } from "@/lib/admin/auth";
import { editorData } from "@/lib/billing/load";
import { docTitle, standing, type Doc } from "@/lib/billing/types";
import { readAll } from "@/lib/studio/data";
import { dayMonth, isoDay } from "@/lib/studio/dates";
import { money } from "@/lib/studio/money";
import type { FinanceEntry } from "@/lib/studio/types";

type Params = Promise<{ id: string }>;

async function Document({ params }: { params: Params }) {
  const { supabase } = await requireArea("money");
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();
  const { data } = await supabase.from("documents").select("*").eq("id", id).maybeSingle();
  if (!data) notFound();
  const doc = data as Doc;
  const title = docTitle(doc.kind);
  const crumbs = [{ label: "Billing", href: "/admin/billing" }, { label: doc.number ?? "Draft" }];

  if (doc.status === "draft") {
    const editor = await editorData(supabase);
    return (
      <>
        <PageHeader crumbs={crumbs} title={`Draft ${title.toLowerCase()}`} description="Not numbered or sent yet." actions={<DeleteDraft id={doc.id} />} />
        <DocumentEditor
          key={doc.id}
          id={doc.id}
          kind={doc.kind}
          clients={editor.clients}
          projects={editor.projects}
          alreadyAgreed={editor.alreadyAgreed}
          initial={{
            client_id: doc.client_id,
            project_id: doc.project_id ?? "",
            issue_date: doc.issue_date,
            due_date: doc.due_date,
            currency: doc.currency,
            tax_name: doc.tax_name,
            tax_rate: String(Number(doc.tax_rate)),
            notes: doc.notes ?? "",
            items: doc.items.map((i) => ({ description: i.description, quantity: String(i.quantity), price: String(i.price) })),
          }}
        />
      </>
    );
  }

  const [payments, related] = await Promise.all([
    readAll<FinanceEntry>(supabase, "finance_entries", "entry_date", (q) => q.eq("invoice_id", doc.id).eq("kind", "income")),
    supabase.from("documents").select("id,kind,number,status").eq(doc.kind === "quote" ? "quote_id" : "id", doc.kind === "quote" ? doc.id : (doc.quote_id ?? doc.id)),
  ]);
  const today = isoDay(new Date());
  const { state, paid, balance } = standing(doc, payments.rows, today);
  const linked = ((related.data ?? []) as Pick<Doc, "id" | "kind" | "number" | "status">[]).find((d) => d.id !== doc.id && d.status !== "void");

  // Opens in the sender's own mail app, so it works without any email service.
  const email = doc.billed_to?.email;
  const subject = `${state === "overdue" ? "Reminder: " : ""}${title} ${doc.number} from ${doc.business?.business_name ?? ""}`;
  const body = [
    `Hello ${doc.billed_to?.contact_person || doc.billed_to?.name || ""},`,
    "",
    state === "overdue"
      ? `A friendly reminder that invoice ${doc.number} was due on ${dayMonth(doc.due_date)}. The balance is ${money(balance, doc.currency)}.`
      : `Please find ${title.toLowerCase()} ${doc.number} for ${money(Number(doc.total), doc.currency)}, ${doc.kind === "quote" ? "valid until" : "due"} ${dayMonth(doc.due_date)}.`,
    "",
    "Thank you.",
  ].join("\n");

  return (
    <>
      <PageHeader
        crumbs={crumbs}
        title={`${title} ${doc.number}`}
        description={`${doc.billed_to?.name} · ${dayMonth(doc.issue_date)}`}
        actions={
          <div className="flex flex-wrap gap-2">
            <a href={`/admin/print/document/${doc.id}`} className={buttonVariants({ variant: "outline" })}>
              <Printer />
              Print / PDF
            </a>
            {email && doc.status !== "void" ? (
              <a
                href={`mailto:${encodeURIComponent(email)}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`}
                className={buttonVariants({ variant: "outline" })}
              >
                <Mail />
                {state === "overdue" ? "Remind" : "Email"}
              </a>
            ) : null}
            {doc.kind === "quote" ? <QuoteActions id={doc.id} status={doc.status} invoiceId={linked?.id ?? null} /> : null}
            {doc.kind === "invoice" && balance > 0 ? <RecordPayment invoiceId={doc.id} balance={balance} today={today} /> : null}
            {doc.kind === "invoice" && doc.status === "sent" && paid === 0 ? <VoidInvoice id={doc.id} number={doc.number!} /> : null}
          </div>
        }
      />
      <div className="grid items-start gap-4 p-4 md:p-6 lg:grid-cols-3">
        <Card className="min-w-0 lg:col-span-2">
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle>Lines</CardTitle>
            <Tag value={state} />
          </CardHeader>
          <CardContent className="grid gap-3">
            <ul className="divide-y">
              {doc.items.map((item, i) => (
                <li key={i} className="flex justify-between gap-3 py-2">
                  <span className="min-w-0 break-words">
                    {item.description}
                    <span className="block text-xs text-muted-foreground">
                      {item.quantity} × {money(Number(item.price), doc.currency)}
                    </span>
                  </span>
                  <span className="tabular-nums">{money(Math.round(item.quantity * item.price * 100) / 100, doc.currency)}</span>
                </li>
              ))}
            </ul>
            <dl className="ml-auto grid w-full max-w-xs gap-1 border-t pt-3 tabular-nums">
              {Number(doc.tax) ? (
                <>
                  <div className="flex justify-between"><dt>Subtotal</dt><dd>{money(Number(doc.subtotal), doc.currency)}</dd></div>
                  <div className="flex justify-between"><dt>{doc.tax_name || "Tax"} ({Number(doc.tax_rate)}%)</dt><dd>{money(Number(doc.tax), doc.currency)}</dd></div>
                </>
              ) : null}
              <div className="flex justify-between font-semibold"><dt>Total</dt><dd>{money(Number(doc.total), doc.currency)}</dd></div>
              {doc.kind === "invoice" && doc.status === "sent" ? (
                <>
                  <div className="flex justify-between"><dt>Paid</dt><dd>{money(paid, doc.currency)}</dd></div>
                  <div className="flex justify-between font-semibold"><dt>Balance</dt><dd data-testid="balance">{money(balance, doc.currency)}</dd></div>
                </>
              ) : null}
            </dl>
          </CardContent>
        </Card>

        <div className="grid gap-4">
          {linked ? (
            <Card>
              <CardContent>
                <Link href={`/admin/billing/${linked.id}`} className="font-medium underline underline-offset-4">
                  {linked.kind === "quote" ? "From quote" : "Invoice"} {linked.number ?? "(draft)"}
                </Link>
              </CardContent>
            </Card>
          ) : null}
          {doc.kind === "invoice" ? (
            <Card>
              <CardHeader>
                <CardTitle>Payments</CardTitle>
                <CardDescription>Due {dayMonth(doc.due_date)}</CardDescription>
              </CardHeader>
              <CardContent className="divide-y">
                {payments.rows.length === 0 ? <Empty>Nothing received yet.</Empty> : null}
                {payments.rows.map((p) => (
                  <div key={p.id} className="flex items-center justify-between gap-2 py-2">
                    <span>
                      <span className="block font-medium tabular-nums">{money(Number(p.amount), p.currency)}</span>
                      <span className="block text-xs text-muted-foreground">
                        {dayMonth(p.entry_date)} · {p.method ? words(p.method) : "—"} · {p.receipt_number}
                      </span>
                    </span>
                    <a href={`/admin/print/receipt/${p.id}`} className={buttonVariants({ variant: "ghost", size: "sm" })}>
                      <Receipt />
                      Receipt
                    </a>
                  </div>
                ))}
              </CardContent>
            </Card>
          ) : null}
        </div>
      </div>
    </>
  );
}

export default function DocumentPage({ params }: { params: Params }) {
  return (
    <Suspense fallback={<Skeleton className="m-6 h-96" />}>
      <Document params={params} />
    </Suspense>
  );
}
