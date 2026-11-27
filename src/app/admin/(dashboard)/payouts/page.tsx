import { Suspense } from "react";
import { LinkTabs } from "@/components/admin/link-tabs";
import { PageHeader } from "@/components/admin/page-header";
import { DueTable, PayoutsTable, RatesTable } from "@/components/admin/tables/payout-tables";
import { PayoutDialog } from "@/components/billing/payout-controls";
import { BillingSetup } from "@/components/billing/setup-notice";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { requireArea } from "@/lib/admin/auth";
import { priceAssignment } from "@/lib/billing/owed";
import type { CrewRate, Payout } from "@/lib/billing/types";
import { readAll } from "@/lib/studio/data";
import { dayMonth, isoDay, span } from "@/lib/studio/dates";
import { CURRENCIES } from "@/lib/studio/entities";
import { money } from "@/lib/studio/money";
import type { Allocation, Crew, Project } from "@/lib/studio/types";

const TABS = ["pay", "schedule", "paid", "rates"] as const;
type Search = Promise<{ tab?: string }>;

async function Payouts({ searchParams }: { searchParams: Search }) {
  const { supabase } = await requireArea("money");
  const asked = (await searchParams).tab;
  const view = TABS.find((t) => t === asked) ?? "pay";

  const [payouts, rates, crew, projects, allocations] = await Promise.all([
    readAll<Payout>(supabase, "crew_payouts", "work_date"),
    supabase.from("crew_rates").select("*"),
    readAll<Crew>(supabase, "crew", "name"),
    readAll<Project>(supabase, "projects", "name"),
    // Only work that has finished can be owed.
    readAll<Allocation>(supabase, "allocations", "starts_at", (q) => q.lte("ends_at", new Date().toISOString())),
  ]);
  if (payouts.failed || rates.error) return <BillingSetup />;

  const today = isoDay(new Date());
  const rateOf = new Map(((rates.data ?? []) as CrewRate[]).map((r) => [r.crew_id, r]));
  const nameOf = new Map(crew.rows.map((c) => [c.id, c.name]));
  const projectName = new Map(projects.rows.map((p) => [p.id, p.name]));
  const crewOptions = crew.rows.map((c) => ({ value: c.id, label: c.name }));
  const projectOptions = projects.rows.map((p) => ({ value: p.id, label: p.name }));

  const claimed = new Set(payouts.rows.map((p) => p.allocation_id));
  const dueRows = allocations.rows
    .filter((a) => a.crew_id && !claimed.has(a.id))
    .map((a) => {
      const rate = rateOf.get(a.crew_id!);
      const priced = rate ? priceAssignment(a, rate) : null;
      const what = a.note || (a.project_id ? projectName.get(a.project_id) : "") || "Crew work";
      return {
        id: a.id,
        who: nameOf.get(a.crew_id!) ?? "—",
        date: a.starts_at,
        when: `${dayMonth(a.starts_at)} · ${span(a.starts_at, a.ends_at)}`,
        worked: priced && rate ? `${priced.quantity} ${rate.unit}${priced.quantity === 1 ? "" : "s"}` : what,
        amount: priced && rate ? money(priced.amount, rate.currency) : null,
        initial: {
          crew_id: a.crew_id!,
          project_id: a.project_id ?? "",
          description: what.slice(0, 200),
          work_date: a.starts_at.slice(0, 10),
          amount: priced ? String(priced.amount) : "",
          currency: rate?.currency ?? ("SLE" as const),
        },
      };
    });

  const listed = (status: Payout["status"]) =>
    payouts.rows
      .filter((p) => p.status === status)
      .map((p) => ({
        id: p.id,
        who: nameOf.get(p.crew_id) ?? "—",
        description: [p.description, p.project_id ? projectName.get(p.project_id) : null].filter(Boolean).join(" · "),
        date: p.work_date,
        dateLabel: dayMonth(p.work_date),
        amount: money(Number(p.amount), p.currency),
        status: p.status,
        paid: p.paid_on ? `${dayMonth(p.paid_on)} · ${p.method ?? ""}` : "—",
      }));

  const owing = CURRENCIES.map((currency) => ({
    currency,
    total: payouts.rows.filter((p) => p.status === "pending" && p.currency === currency).reduce((t, p) => t + Math.round(Number(p.amount) * 100), 0) / 100,
  })).filter((o) => o.total);

  return (
    <>
      <PageHeader
        crumbs={[{ label: "Payouts" }]}
        title="Crew payouts"
        description="What freelancers are owed, and what has been paid."
        actions={
          <PayoutDialog
            label="New payout"
            allocationId={null}
            crew={crewOptions}
            projects={projectOptions}
            initial={{ crew_id: "", project_id: "", description: "", work_date: today, amount: "", currency: "SLE" }}
          />
        }
      />
      <div className="grid min-w-0 gap-4 p-4 md:p-6">
        {owing.length ? (
          <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
            {owing.map((o) => (
              <Card key={o.currency}>
                <CardHeader>
                  <CardDescription>To pay</CardDescription>
                  <CardTitle className="text-xl tabular-nums">{money(o.total, o.currency)}</CardTitle>
                </CardHeader>
              </Card>
            ))}
          </div>
        ) : null}
        <LinkTabs
          label="Payouts"
          value={view}
          items={[
            { value: "pay", label: "To pay", href: "/admin/payouts" },
            { value: "schedule", label: `From schedule (${dueRows.length})`, href: "/admin/payouts?tab=schedule" },
            { value: "paid", label: "Paid", href: "/admin/payouts?tab=paid" },
            { value: "rates", label: "Rates", href: "/admin/payouts?tab=rates" },
          ]}
        />
        <Card className="min-w-0">
          <CardContent>
            {view === "rates" ? (
              <RatesTable
                rows={crew.rows.map((c) => {
                  const r = rateOf.get(c.id);
                  return {
                    crewId: c.id,
                    name: c.name,
                    job: c.job ?? "",
                    has: Boolean(r),
                    rate: r ? `${money(Number(r.rate), r.currency)} per ${r.unit}` : "—",
                    initial: { rate: r ? String(Number(r.rate)) : "", unit: r?.unit ?? "day", currency: r?.currency ?? "SLE" },
                  };
                })}
              />
            ) : view === "schedule" ? (
              <DueTable rows={dueRows} crew={crewOptions} projects={projectOptions} />
            ) : (
              <PayoutsTable key={view} rows={listed(view === "paid" ? "paid" : "pending")} today={today} empty={view === "paid" ? "Nothing paid yet." : "Nothing waiting to be paid."} />
            )}
          </CardContent>
        </Card>
      </div>
    </>
  );
}

export default function PayoutsPage({ searchParams }: { searchParams: Search }) {
  return (
    <Suspense fallback={<Skeleton className="m-6 h-96" />}>
      <Payouts searchParams={searchParams} />
    </Suspense>
  );
}
