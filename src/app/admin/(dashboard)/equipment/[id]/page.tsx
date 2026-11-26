import { notFound } from "next/navigation";
import { Suspense } from "react";
import { LogOut, Pencil, Wallet, Wrench } from "lucide-react";
import { z } from "zod";
import { PageHeader } from "@/components/admin/page-header";
import { LoanHistory, MaintenanceTable } from "@/components/admin/tables/equipment-tables";
import { Empty, Tag } from "@/components/studio/bits";
import { CheckIn } from "@/components/studio/check-in";
import { GearSetup } from "@/components/studio/gear-setup";
import { RecordDialog } from "@/components/studio/record-dialog";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { requireMember } from "@/lib/admin/auth";
import { readAll } from "@/lib/studio/data";
import { dayMonth, isoDay, span } from "@/lib/studio/dates";
import { gearState } from "@/lib/studio/gear";
import type { Allocation, Crew, Equipment, Loan, Maintenance, Project } from "@/lib/studio/types";

type Params = Promise<{ id: string }>;

async function Detail({ params }: { params: Params }) {
  const { supabase, role } = await requireMember();
  const isAdmin = role === "admin";
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();
  const { data } = await supabase.from("equipment").select("*").eq("id", id).maybeSingle();
  if (!data) notFound();
  const item = data as Equipment;
  const now = new Date();
  const today = isoDay(now);

  const [loans, jobs, upcoming, crew, projects] = await Promise.all([
    readAll<Loan>(supabase, "equipment_loans", "out_at", (q) => q.eq("equipment_id", id)),
    readAll<Maintenance>(supabase, "maintenance", "started_on", (q) => q.eq("equipment_id", id)),
    readAll<Allocation>(supabase, "allocations", "starts_at", (q) => q.eq("equipment_id", id).gt("ends_at", now.toISOString())),
    readAll<Crew>(supabase, "crew", "name"),
    readAll<Project>(supabase, "projects", "name"),
  ]);
  if (loans.failed) return <GearSetup />;

  const { state, loan } = gearState(item, loans.rows, now);
  const who = (l: Loan) => (l.crew_id ? (crew.rows.find((c) => c.id === l.crew_id)?.name ?? "—") : (l.holder ?? "—"));
  const itemOptions = { equipment_id: [{ value: item.id, label: item.name }] };
  const loanOptions = {
    ...itemOptions,
    crew_id: crew.rows.filter((c) => c.active).map((c) => ({ value: c.id, label: c.name })),
    project_id: projects.rows.map((p) => ({ value: p.id, label: p.name })),
  };
  const facts = [
    ["Category", item.category],
    ["Serial or tag", item.serial],
    ["Insurer", item.insurer],
    ["Policy number", item.policy_number],
    ["Insured until", item.insured_until ? dayMonth(item.insured_until) : null],
    ["Next service due", item.next_service_on ? dayMonth(item.next_service_on) : null],
    ["Hired from", item.hired_from],
    ["Hire ends", item.hire_ends_on ? dayMonth(item.hire_ends_on) : null],
    ["Notes", item.notes],
  ].filter(([, v]) => v) as [string, string][];

  return (
    <>
      <PageHeader
        crumbs={[{ label: "Equipment", href: "/admin/equipment" }, { label: item.name }]}
        title={item.name}
        description={[item.category, item.serial].filter(Boolean).join(" · ")}
        actions={
          <>
            {loan ? <CheckIn loanId={loan.id} item={item.name} size="default" /> : null}
            {state === "available" ? (
              <RecordDialog
                name="loan"
                preset={{ equipment_id: id, out_at: now.toISOString().slice(0, 16), due_at: `${isoDay(new Date(now.getTime() + 86_400_000))}T17:00` }}
                options={loanOptions}
                trigger={<Button />}
              >
                <LogOut />
                Check out
              </RecordDialog>
            ) : null}
            <RecordDialog name="maintenance" preset={{ equipment_id: id, started_on: today }} options={itemOptions} trigger={<Button variant="outline" />}>
              <Wrench />
              Maintenance
            </RecordDialog>
            {isAdmin ? (
              <>
                <RecordDialog
                  name="finance"
                  preset={{ kind: "expense", category: "Maintenance", description: item.name.slice(0, 200), entry_date: today }}
                  trigger={<Button variant="outline" />}
                >
                  <Wallet />
                  Record cost
                </RecordDialog>
                <RecordDialog name="equipment" record={item} canDelete trigger={<Button variant="outline" />}>
                  <Pencil />
                  Edit
                </RecordDialog>
              </>
            ) : null}
          </>
        }
      />
      <div className="grid items-start gap-4 p-4 md:p-6 lg:grid-cols-2">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle>Right now</CardTitle>
            <Tag value={state} />
          </CardHeader>
          <CardContent className="grid gap-2 text-sm">
            {loan ? (
              <>
                <p>
                  With <b>{who(loan)}</b> {loan.kind === "rental" ? "(rented out)" : ""}
                </p>
                <p className={state === "overdue_return" ? "text-destructive" : "text-muted-foreground"}>
                  Out {dayMonth(loan.out_at)}, due back {dayMonth(loan.due_at)}
                </p>
                {loan.note ? <p className="text-muted-foreground">{loan.note}</p> : null}
              </>
            ) : (
              <p className="text-muted-foreground">{state === "available" ? "In the studio." : state === "retired" ? "No longer in use." : "Away for repair."}</p>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Coming up</CardTitle>
            <CardDescription>Scheduled assignments</CardDescription>
          </CardHeader>
          <CardContent className="divide-y">
            {upcoming.rows.length === 0 ? <Empty>Nothing scheduled.</Empty> : null}
            {upcoming.rows.slice(0, 6).map((a) => (
              <p key={a.id} className="py-2 text-sm">
                {dayMonth(a.starts_at)} · {span(a.starts_at, a.ends_at)}
                <span className="block text-xs text-muted-foreground">
                  {a.note || projects.rows.find((p) => p.id === a.project_id)?.name}
                </span>
              </p>
            ))}
          </CardContent>
        </Card>

        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Details and cover</CardTitle>
          </CardHeader>
          <CardContent>
            {facts.length === 0 ? (
              <Empty>No details recorded.</Empty>
            ) : (
              <dl className="grid gap-4 sm:grid-cols-3">
                {facts.map(([label, value]) => (
                  <div key={label} className="min-w-0">
                    <dt className="text-xs text-muted-foreground">{label}</dt>
                    <dd className="font-medium break-words">{value}</dd>
                  </div>
                ))}
              </dl>
            )}
          </CardContent>
        </Card>

        <Card className="min-w-0">
          <CardHeader>
            <CardTitle>Check-out history</CardTitle>
          </CardHeader>
          <CardContent>
            <LoanHistory
              rows={loans.rows.map((l) => ({
                id: l.id,
                who: who(l),
                kind: l.kind === "rental" ? "Rented out" : "Studio use",
                out: l.out_at,
                outLabel: dayMonth(l.out_at),
                backLabel: l.returned_at ? dayMonth(l.returned_at) : "Still out",
                note: l.return_note ?? l.note ?? "",
              }))}
            />
          </CardContent>
        </Card>

        <Card className="min-w-0">
          <CardHeader>
            <CardTitle>Maintenance</CardTitle>
          </CardHeader>
          <CardContent>
            <MaintenanceTable
              showItem={false}
              canDelete={isAdmin}
              options={itemOptions}
              rows={jobs.rows.map((j) => ({
                id: j.id,
                record: j,
                item: item.name,
                itemId: id,
                kind: j.kind,
                description: [j.description, j.serviced_by].filter(Boolean).join(" · "),
                started: j.started_on,
                startedLabel: dayMonth(j.started_on),
                finishedLabel: j.finished_on ? dayMonth(j.finished_on) : "Open",
                open: !j.finished_on,
              }))}
            />
          </CardContent>
        </Card>
      </div>
    </>
  );
}

export default function ItemPage({ params }: { params: Params }) {
  return (
    <Suspense fallback={<Skeleton className="m-6 h-96" />}>
      <Detail params={params} />
    </Suspense>
  );
}
