import Link from "next/link";
import { Suspense } from "react";
import { Plus, Settings2 } from "lucide-react";
import { LinkTabs } from "@/components/admin/link-tabs";
import { PageHeader } from "@/components/admin/page-header";
import { BillingTable } from "@/components/admin/tables/billing-table";
import { BillingSetup } from "@/components/billing/setup-notice";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { requireArea } from "@/lib/admin/auth";
import { standing, type Doc } from "@/lib/billing/types";
import { readAll } from "@/lib/studio/data";
import { dayMonth, isoDay } from "@/lib/studio/dates";
import { CURRENCIES } from "@/lib/studio/entities";
import { money } from "@/lib/studio/money";
import type { Client, FinanceEntry } from "@/lib/studio/types";

type Search = Promise<{ tab?: string }>;

async function Billing({ searchParams }: { searchParams: Search }) {
  const { supabase } = await requireArea("money");
  const kind = (await searchParams).tab === "quotes" ? "quote" : "invoice";
  const [docs, clients, payments] = await Promise.all([
    readAll<Doc>(supabase, "documents", "created_at"),
    readAll<Client>(supabase, "clients", "name"),
    readAll<FinanceEntry>(supabase, "finance_entries", "entry_date", (q) => q.eq("kind", "income")),
  ]);
  if (docs.failed) return <BillingSetup />;

  const today = isoDay(new Date());
  const clientName = new Map(clients.rows.map((c) => [c.id, c.name]));
  const all = docs.rows.map((d) => ({ doc: d, ...standing(d, payments.rows, today) }));
  const rows = all
    .filter((r) => r.doc.kind === kind)
    .map(({ doc, state, balance }) => ({
      id: doc.id,
      number: doc.number ?? "Draft",
      client: doc.billed_to?.name ?? clientName.get(doc.client_id) ?? "",
      date: doc.issue_date,
      dateLabel: dayMonth(doc.issue_date),
      due: doc.due_date,
      dueLabel: dayMonth(doc.due_date),
      totalKey: `${doc.currency}:${Number(doc.total).toFixed(2).padStart(16, "0")}`,
      total: money(Number(doc.total), doc.currency),
      balance: balance ? money(balance, doc.currency) : "—",
      state,
    }));

  const sum = (currency: string, pick: (state: string) => boolean) =>
    all.filter((r) => r.doc.kind === "invoice" && r.doc.currency === currency && pick(r.state)).reduce((t, r) => t + Math.round(r.balance * 100), 0) / 100;
  const figures = CURRENCIES.map((currency) => ({ currency, owing: sum(currency, () => true), overdue: sum(currency, (s) => s === "overdue") })).filter((f) => f.owing);

  return (
    <>
      <PageHeader
        crumbs={[{ label: "Billing" }]}
        title="Quotes & invoices"
        description="Send a price, bill the work and see who still owes."
        actions={
          <>
            <Link href={`/admin/billing/new?kind=${kind}`} className={buttonVariants()}>
              <Plus />
              New {kind}
            </Link>
            <Link href="/admin/billing/settings" className={buttonVariants({ variant: "outline" })}>
              <Settings2 />
              Billing details
            </Link>
          </>
        }
      />
      <div className="grid min-w-0 gap-4 p-4 md:p-6">
        {figures.length ? (
          <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
            {figures.flatMap((f) => [
              <Card key={`${f.currency}-owing`}>
                <CardHeader>
                  <CardDescription>Owed to you</CardDescription>
                  <CardTitle className="text-xl tabular-nums">{money(f.owing, f.currency)}</CardTitle>
                </CardHeader>
              </Card>,
              <Card key={`${f.currency}-late`}>
                <CardHeader>
                  <CardDescription>Of which overdue</CardDescription>
                  <CardTitle className={`text-xl tabular-nums ${f.overdue ? "text-destructive" : ""}`}>{money(f.overdue, f.currency)}</CardTitle>
                </CardHeader>
              </Card>,
            ])}
          </div>
        ) : null}
        <LinkTabs
          label="Documents"
          value={kind === "quote" ? "quotes" : "invoices"}
          items={[
            { value: "invoices", label: "Invoices", href: "/admin/billing" },
            { value: "quotes", label: "Quotes", href: "/admin/billing?tab=quotes" },
          ]}
        />
        <Card className="min-w-0">
          <CardContent>
            <BillingTable key={kind} rows={rows} empty={`No ${kind}s yet.`} />
          </CardContent>
        </Card>
      </div>
    </>
  );
}

export default function BillingPage({ searchParams }: { searchParams: Search }) {
  return (
    <Suspense fallback={<Skeleton className="m-6 h-96" />}>
      <Billing searchParams={searchParams} />
    </Suspense>
  );
}
