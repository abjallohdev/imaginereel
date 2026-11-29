import { Suspense } from "react";
import { LinkTabs } from "@/components/admin/link-tabs";
import { Download, Plus } from "lucide-react";
import { EntriesTable, PerformanceTable } from "@/components/admin/tables/finance-tables";
import { PageHeader } from "@/components/admin/page-header";
import { Empty, SetupNotice } from "@/components/studio/bits";
import { RecordDialog } from "@/components/studio/record-dialog";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { requireArea } from "@/lib/admin/auth";
import { readAll } from "@/lib/studio/data";
import { isoDay } from "@/lib/studio/dates";
import { CURRENCIES } from "@/lib/studio/entities";
import { byMonth, money, totals } from "@/lib/studio/money";
import type { Booking, FinanceEntry, Project } from "@/lib/studio/types";

const MONTHS = ["J", "F", "M", "A", "M", "J", "J", "A", "S", "O", "N", "D"];
type Search = Promise<{ year?: string }>;

async function Finance({ searchParams }: { searchParams: Search }) {
  const { supabase } = await requireArea("money");
  const thisYear = new Date().getUTCFullYear();
  const asked = Number((await searchParams).year);
  const year = Number.isInteger(asked) && asked >= 2000 && asked <= 2100 ? asked : thisYear;

  const [finance, projects, bookings] = await Promise.all([
    readAll<FinanceEntry>(supabase, "finance_entries", "entry_date"),
    readAll<Project>(supabase, "projects", "name"),
    readAll<Booking>(supabase, "bookings", "starts_at"),
  ]);
  if (finance.failed) return <SetupNotice />;

  const inYear = finance.rows.filter((e) => e.entry_date.startsWith(String(year)));
  const projectName = new Map(projects.rows.map((p) => [p.id, p.name]));
  const options = {
    project_id: projects.rows.map((p) => ({ value: p.id, label: p.name })),
    booking_id: [...bookings.rows].reverse().map((b) => ({ value: b.id, label: `${b.client_name}, ${b.starts_at.slice(0, 10)}` })),
  };
  const used = CURRENCIES.filter((c) => finance.rows.some((e) => e.currency === c));
  // A steady list, so the tabs stay put when you choose one: recent years, next year,
  // and any other year that has entries.
  const years = [
    ...new Set([thisYear - 2, thisYear - 1, thisYear, thisYear + 1, year, ...finance.rows.map((e) => Number(e.entry_date.slice(0, 4)))]),
  ].sort((a, b) => a - b);
  const entryRows = inYear.map((e) => ({ ...e, project: (e.project_id && projectName.get(e.project_id)) || "" }));
  const performanceRows = projects.rows.flatMap((p) =>
    used.flatMap((currency) => {
      const entries = finance.rows.filter((e) => e.project_id === p.id && e.currency === currency);
      return entries.length ? [{ projectId: p.id, project: p.name, currency, ...totals(entries) }] : [];
    }),
  );

  return (
    <>
      <PageHeader
        crumbs={[{ label: "Finance" }]}
        title={`Finance ${year}`}
        description="Each currency is totalled on its own; nothing is converted."
        actions={
          <>
            <RecordDialog name="finance" preset={{ entry_date: isoDay(new Date()) }} options={options} trigger={<Button />}>
              <Plus />
              Add entry
            </RecordDialog>
            <a href={`/admin/finance/export?year=${year}`} className={buttonVariants({ variant: "outline" })}>
              <Download />
              Export CSV
            </a>
          </>
        }
      />
      <div className="grid min-w-0 gap-4 p-4 md:p-6">
        <LinkTabs
          label="Year"
          value={String(year)}
          items={years.map((y) => ({ value: String(y), label: String(y), href: `/admin/finance?year=${y}` }))}
        />

        {used.length === 0 ? (
          <Card>
            <CardContent>
              <Empty
                action={
                  <RecordDialog name="finance" preset={{ entry_date: isoDay(new Date()) }} options={options} trigger={<Button />}>
                    <Plus />
                    Add entry
                  </RecordDialog>
                }
              >
                No money recorded yet. Add a fee, payment, budget or expense.
              </Empty>
            </CardContent>
          </Card>
        ) : null}

        {used.map((currency) => {
          const entries = inYear.filter((e) => e.currency === currency);
          const t = totals(entries);
          // What is still owed doesn't reset at New Year, so it looks across all time.
          const owed = totals(finance.rows.filter((e) => e.currency === currency)).outstanding;
          const months = byMonth(entries, year);
          const peak = Math.max(1, ...months.flatMap((m) => [m.received, m.spent]));
          return (
            <section key={currency} className="grid min-w-0 gap-4">
              <h2 className="text-lg font-semibold">{currency}</h2>
              <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
                {([
                  ["Received", t.received, `${money(t.agreed, currency)} agreed this year`],
                  ["Spent", t.spent, `${money(t.budget, currency)} budgeted`],
                  ["Net", t.net, "Received less spent"],
                  ["Outstanding", owed, "Owed on agreed fees, all years"],
                ] as const).map(([label, value, note]) => (
                  <Card key={label}>
                    <CardHeader>
                      <CardDescription>{label}</CardDescription>
                      <CardTitle className={`text-xl break-words tabular-nums ${value < 0 ? "text-destructive" : ""}`}>{money(value, currency)}</CardTitle>
                    </CardHeader>
                    <CardContent className="text-xs text-muted-foreground">{note}</CardContent>
                  </Card>
                ))}
              </div>
              <Card>
                <CardHeader>
                  <CardTitle>Month by month</CardTitle>
                  <CardDescription className="flex gap-4">
                    <span className="flex items-center gap-1.5"><i className="size-3 rounded-sm bg-(--gold)" />Received</span>
                    <span className="flex items-center gap-1.5"><i className="size-3 rounded-sm bg-primary" />Spent</span>
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="grid h-44 grid-cols-12 items-end gap-1 sm:gap-3" role="img" aria-label={`Received and spent by month in ${currency}`}>
                    {months.map((m) => (
                      <div key={m.month} className="grid h-full grid-rows-[1fr_auto] gap-1" title={`Received ${money(m.received, currency)}, spent ${money(m.spent, currency)}`}>
                        <div className="flex items-end justify-center gap-0.5">
                          <span className="w-1/2 max-w-4 rounded-t bg-(--gold)" style={{ height: `${(m.received / peak) * 100}%` }} />
                          <span className="w-1/2 max-w-4 rounded-t bg-primary" style={{ height: `${(m.spent / peak) * 100}%` }} />
                        </div>
                        <span className="text-center text-xs text-muted-foreground">{MONTHS[m.month]}</span>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>
            </section>
          );
        })}

        {used.length ? (
          <Card className="min-w-0">
            <CardHeader>
              <CardTitle>Project performance</CardTitle>
              <CardDescription>All time, by project and currency</CardDescription>
            </CardHeader>
            <CardContent>
              <PerformanceTable rows={performanceRows} />
            </CardContent>
          </Card>
        ) : null}

        <Card className="min-w-0">
          <CardHeader>
            <CardTitle>Entries in {year}</CardTitle>
            <CardDescription>{inYear.length} recorded</CardDescription>
          </CardHeader>
          <CardContent>
            <EntriesTable rows={entryRows} options={options} />
          </CardContent>
        </Card>
      </div>
    </>
  );
}

export default function FinancePage({ searchParams }: { searchParams: Search }) {
  return (
    <Suspense fallback={<Skeleton className="m-6 h-96" />}>
      <Finance searchParams={searchParams} />
    </Suspense>
  );
}
