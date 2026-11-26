import { Suspense } from "react";
import { LogOut, Plus, Wrench } from "lucide-react";
import { LinkTabs } from "@/components/admin/link-tabs";
import { PageHeader } from "@/components/admin/page-header";
import { GearTable, MaintenanceTable } from "@/components/admin/tables/equipment-tables";
import { RecordDialog } from "@/components/studio/record-dialog";
import { GearSetup } from "@/components/studio/gear-setup";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { requireMember } from "@/lib/admin/auth";
import { readAll } from "@/lib/studio/data";
import { dayMonth, isoDay } from "@/lib/studio/dates";
import { gearState } from "@/lib/studio/gear";
import type { Crew, Equipment, Loan, Maintenance, Project } from "@/lib/studio/types";

type Search = Promise<{ tab?: string }>;

async function Gear({ searchParams }: { searchParams: Search }) {
  const { supabase, role } = await requireMember();
  const isAdmin = role === "admin";
  const asked = (await searchParams).tab;
  const view = asked === "out" || asked === "maintenance" ? asked : "gear";

  const [items, loans, jobs, crew, projects] = await Promise.all([
    readAll<Equipment>(supabase, "equipment", "name"),
    readAll<Loan>(supabase, "equipment_loans", "out_at"),
    readAll<Maintenance>(supabase, "maintenance", "started_on"),
    readAll<Crew>(supabase, "crew", "name"),
    readAll<Project>(supabase, "projects", "name"),
  ]);
  if (items.failed || loans.failed) return <GearSetup />;

  const now = new Date();
  const today = isoDay(now);
  const crewName = new Map(crew.rows.map((c) => [c.id, c.name]));
  const itemName = new Map(items.rows.map((e) => [e.id, e.name]));
  const rows = items.rows.map((item) => {
    const { state, loan } = gearState(item, loans.rows, now);
    return {
      id: item.id,
      name: item.name,
      category: item.category ?? "",
      serial: item.serial ?? "",
      state,
      holder: loan ? ((loan.crew_id ? crewName.get(loan.crew_id) : loan.holder) ?? "") : "",
      due: loan?.due_at ?? "9999",
      dueLabel: loan ? dayMonth(loan.due_at) : "—",
      loanId: loan?.id ?? null,
    };
  });
  const options = {
    equipment_id: rows.filter((r) => r.state === "available").map((r) => ({ value: r.id, label: r.name })),
    crew_id: crew.rows.filter((c) => c.active).map((c) => ({ value: c.id, label: c.name })),
    project_id: projects.rows.map((p) => ({ value: p.id, label: p.name })),
  };
  const jobOptions = { equipment_id: items.rows.map((e) => ({ value: e.id, label: e.name })) };
  const preset = { out_at: now.toISOString().slice(0, 16), due_at: `${isoDay(new Date(now.getTime() + 86_400_000))}T17:00` };
  const count = (state: string) => rows.filter((r) => r.state === state).length;

  return (
    <>
      <PageHeader
        crumbs={[{ label: "Equipment" }]}
        title="Equipment"
        description="What you own, where it is and what needs attention."
        actions={
          <>
            <RecordDialog name="loan" preset={preset} options={options} trigger={<Button />}>
              <LogOut />
              Check out
            </RecordDialog>
            <RecordDialog name="maintenance" preset={{ started_on: today }} options={jobOptions} trigger={<Button variant="outline" />}>
              <Wrench />
              Maintenance
            </RecordDialog>
            {isAdmin ? (
              <RecordDialog name="equipment" trigger={<Button variant="outline" />}>
                <Plus />
                Add item
              </RecordDialog>
            ) : null}
          </>
        }
      />
      <div className="grid min-w-0 gap-4 p-4 md:p-6">
        <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
          {(
            [
              ["Available", count("available"), false],
              ["Out", count("out") + count("overdue_return"), false],
              ["Overdue back", count("overdue_return"), true],
              ["In repair", count("in_repair"), false],
            ] as const
          ).map(([label, value, warn]) => (
            <Card key={label}>
              <CardHeader>
                <CardDescription>{label}</CardDescription>
                <CardTitle className={`text-3xl tabular-nums ${warn && value ? "text-destructive" : ""}`}>{value}</CardTitle>
              </CardHeader>
            </Card>
          ))}
        </div>
        <LinkTabs
          label="Equipment"
          value={view}
          items={[
            { value: "gear", label: "All gear", href: "/admin/equipment" },
            { value: "out", label: "Out now", href: "/admin/equipment?tab=out" },
            { value: "maintenance", label: "Maintenance", href: "/admin/equipment?tab=maintenance" },
          ]}
        />
        <Card className="min-w-0">
          <CardContent>
            {view === "maintenance" ? (
              <MaintenanceTable
                canDelete={isAdmin}
                options={jobOptions}
                rows={jobs.rows.map((j) => ({
                  id: j.id,
                  record: j,
                  item: itemName.get(j.equipment_id) ?? "—",
                  itemId: j.equipment_id,
                  kind: j.kind,
                  description: [j.description, j.serviced_by].filter(Boolean).join(" · "),
                  started: j.started_on,
                  startedLabel: dayMonth(j.started_on),
                  finishedLabel: j.finished_on ? dayMonth(j.finished_on) : j.expected_back ? `Due ${dayMonth(j.expected_back)}` : "Open",
                  open: !j.finished_on,
                }))}
              />
            ) : (
              <GearTable key={view} rows={view === "out" ? rows.filter((r) => r.loanId) : rows} options={options} preset={preset} />
            )}
          </CardContent>
        </Card>
      </div>
    </>
  );
}

export default function EquipmentPage({ searchParams }: { searchParams: Search }) {
  return (
    <Suspense fallback={<Skeleton className="m-6 h-96" />}>
      <Gear searchParams={searchParams} />
    </Suspense>
  );
}
