import Link from "next/link";
import { Suspense } from "react";
import { Download, Pencil, Plus } from "lucide-react";
import { PageHeader } from "@/components/admin/page-header";
import { Empty, SetupNotice } from "@/components/studio/bits";
import { RecordDialog } from "@/components/studio/record-dialog";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { requireAdmin } from "@/lib/admin/auth";
import { readAll } from "@/lib/studio/data";
import { dayMonth, isoDay } from "@/lib/studio/dates";
import { CURRENCIES, FINANCE_KINDS } from "@/lib/studio/entities";
import { byMonth, money, totals } from "@/lib/studio/money";
import type { Booking, FinanceEntry, Project } from "@/lib/studio/types";

const SHOWN = 100;
const KIND = { agreed: "Agreed fee", income: "Received", budget: "Budget", expense: "Expense" } as const;
const MONTHS = ["J", "F", "M", "A", "M", "J", "J", "A", "S", "O", "N", "D"];
type Search = Promise<{ year?: string }>;

async function Finance({ searchParams }: { searchParams: Search }) {
  const { supabase } = await requireAdmin();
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
  const recent = [...inYear].reverse();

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
        <nav aria-label="Year" className="flex gap-1 justify-self-start rounded-lg bg-muted p-1 text-sm">
          {[year - 1, year, year + 1].map((y) => (
            <Link key={y} href={`/admin/finance?year=${y}`} aria-current={y === year ? "page" : undefined} className="rounded-md px-3 py-1.5 text-muted-foreground aria-[current=page]:bg-card aria-[current=page]:font-medium aria-[current=page]:text-foreground aria-[current=page]:shadow-sm">
              {y}
            </Link>
          ))}
        </nav>

        {used.length === 0 ? (
          <Card>
            <CardContent>
              <Empty>No money recorded yet. Add a fee, payment, budget or expense.</Empty>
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
              {finance.rows.some((e) => e.project_id) ? (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Project</TableHead>
                      <TableHead className="text-right">Budget</TableHead>
                      <TableHead className="text-right">Spent</TableHead>
                      <TableHead className="text-right">Received</TableHead>
                      <TableHead className="text-right">Outstanding</TableHead>
                      <TableHead className="text-right">Net</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {projects.rows.flatMap((p) =>
                      used.map((currency) => {
                        const entries = finance.rows.filter((e) => e.project_id === p.id && e.currency === currency);
                        if (!entries.length) return null;
                        const t = totals(entries);
                        const over = t.budget > 0 && t.spent > t.budget;
                        return (
                          <TableRow key={`${p.id}-${currency}`}>
                            <TableCell>
                              <Link href={`/admin/projects/${p.id}`} className="font-medium hover:underline">{p.name}</Link>
                              {over ? <span className="block text-xs text-destructive">Over budget</span> : null}
                            </TableCell>
                            <TableCell className="text-right tabular-nums">{money(t.budget, currency)}</TableCell>
                            <TableCell className={`text-right tabular-nums ${over ? "text-destructive" : ""}`}>{money(t.spent, currency)}</TableCell>
                            <TableCell className="text-right tabular-nums">{money(t.received, currency)}</TableCell>
                            <TableCell className="text-right tabular-nums">{money(t.outstanding, currency)}</TableCell>
                            <TableCell className={`text-right font-medium tabular-nums ${t.net < 0 ? "text-destructive" : ""}`}>{money(t.net, currency)}</TableCell>
                          </TableRow>
                        );
                      }),
                    )}
                  </TableBody>
                </Table>
              ) : (
                <Empty>Link entries to a project to compare them.</Empty>
              )}
            </CardContent>
          </Card>
        ) : null}

        <Card className="min-w-0">
          <CardHeader>
            <CardTitle>Entries in {year}</CardTitle>
            <CardDescription>
              {recent.length > SHOWN ? `Latest ${SHOWN} of ${recent.length}. The export has all of them.` : `${recent.length} recorded`}
            </CardDescription>
          </CardHeader>
          <CardContent>
            {recent.length === 0 ? (
              <Empty>Nothing in {year}.</Empty>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Date</TableHead>
                    <TableHead>Type</TableHead>
                    <TableHead>Description</TableHead>
                    <TableHead className="text-right">Amount</TableHead>
                    <TableHead><span className="sr-only">Edit</span></TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {recent.slice(0, SHOWN).map((e) => (
                    <TableRow key={e.id}>
                      <TableCell>{dayMonth(e.entry_date)}</TableCell>
                      <TableCell title={FINANCE_KINDS.find((k) => k.value === e.kind)?.label}>{KIND[e.kind]}</TableCell>
                      <TableCell className="max-w-64 truncate">
                        {e.description || e.category || "—"}
                        {e.project_id ? <span className="block truncate text-xs text-muted-foreground">{projectName.get(e.project_id)}</span> : null}
                      </TableCell>
                      <TableCell className="text-right tabular-nums">{money(Number(e.amount), e.currency)}</TableCell>
                      <TableCell className="text-right">
                        <RecordDialog name="finance" record={e} options={options} canDelete trigger={<Button size="icon-sm" variant="ghost" aria-label="Edit entry" />}>
                          <Pencil />
                        </RecordDialog>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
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
