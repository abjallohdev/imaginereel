import Link from "next/link";
import { Suspense } from "react";
import { ChevronLeft, ChevronRight, Plus } from "lucide-react";
import { PageHeader } from "@/components/admin/page-header";
import { ScheduleTable } from "@/components/admin/tables/schedule-table";
import { SetupNotice } from "@/components/studio/bits";
import { RecordDialog } from "@/components/studio/record-dialog";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { requireMember } from "@/lib/admin/auth";
import { readAll } from "@/lib/studio/data";
import { addDays, dayMonth, isoDay, parseDay, startOfWeek } from "@/lib/studio/dates";
import type { Allocation, Crew, Equipment, Project } from "@/lib/studio/types";

type Search = Promise<{ week?: string }>;

async function Schedule({ searchParams }: { searchParams: Search }) {
  const { supabase, role } = await requireMember();
  const isAdmin = role === "admin";
  const { week } = await searchParams;
  const start = startOfWeek(parseDay(week) ?? parseDay(isoDay(new Date()))!);
  const end = addDays(start, 7);

  const [crew, kit, allocations, projects] = await Promise.all([
    readAll<Crew>(supabase, "crew", "name"),
    readAll<Equipment>(supabase, "equipment", "name"),
    readAll<Allocation>(supabase, "allocations", "starts_at", (q) =>
      q.lt("starts_at", end.toISOString()).gt("ends_at", start.toISOString()),
    ),
    readAll<Project>(supabase, "projects", "name"),
  ]);
  if (crew.failed || kit.failed || allocations.failed) return <SetupNotice />;

  const projectName = new Map(projects.rows.map((p) => [p.id, p.name]));
  const options = {
    crew_id: crew.rows.filter((c) => c.active).map((c) => ({ value: c.id, label: c.name })),
    equipment_id: kit.rows.filter((e) => e.condition === "available").map((e) => ({ value: e.id, label: e.name })),
    project_id: projects.rows.map((p) => ({ value: p.id, label: p.name })),
  };
  const today = isoDay(new Date());
  const times = (day: string) => ({ starts_at: `${day}T09:00`, ends_at: `${day}T17:00` });
  const defaultDay = today >= isoDay(start) && today < isoDay(end) ? today : isoDay(start);
  const itemsFor = (field: "crew_id" | "equipment_id", id: string) =>
    allocations.rows
      .filter((a) => a[field] === id)
      .map((a) => ({ ...a, label: a.note || (a.project_id ? (projectName.get(a.project_id) ?? "") : "") }));

  const groups = [
    {
      title: "Crew",
      kind: "crew" as const,
      empty: "No crew added yet.",
      rows: crew.rows.map((c) => ({ record: c, id: c.id, name: c.name, sub: c.job ?? "", state: c.active ? null : "unavailable", bookable: c.active, items: itemsFor("crew_id", c.id) })),
    },
    {
      title: "Equipment",
      kind: "equipment" as const,
      empty: "No equipment added yet.",
      rows: kit.rows.map((e) => ({ record: e, id: e.id, name: e.name, sub: e.category ?? "", state: e.condition === "available" ? null : e.condition, bookable: e.condition === "available", items: itemsFor("equipment_id", e.id) })),
    },
  ];

  return (
    <>
      <PageHeader
        crumbs={[{ label: "Crew & equipment" }]}
        title="Crew & equipment"
        description={`Week of ${dayMonth(start)}. Times are GMT.`}
        actions={
          <>
            <RecordDialog name="allocation" preset={times(defaultDay)} options={options} trigger={<Button />}>
              <Plus />
              Assign
            </RecordDialog>
            <Link href={`/admin/schedule?week=${isoDay(addDays(start, -7))}`} aria-label="Previous week" className={buttonVariants({ variant: "outline", size: "icon" })}>
              <ChevronLeft />
            </Link>
            <Link href="/admin/schedule" className={buttonVariants({ variant: "outline" })}>
              This week
            </Link>
            <Link href={`/admin/schedule?week=${isoDay(end)}`} aria-label="Next week" className={buttonVariants({ variant: "outline", size: "icon" })}>
              <ChevronRight />
            </Link>
          </>
        }
      />
      <div className="grid min-w-0 gap-4 p-4 md:p-6">
        {groups.map((group) => (
          <Card key={group.title} className="min-w-0">
            <CardHeader className="flex flex-row items-center justify-between">
              <CardTitle>{group.title}</CardTitle>
              {isAdmin ? (
                <RecordDialog name={group.kind} trigger={<Button size="sm" variant="outline" />}>
                  <Plus />
                  Add {group.kind === "crew" ? "person" : "item"}
                </RecordDialog>
              ) : null}
            </CardHeader>
            <CardContent>
              <ScheduleTable
                // A new week starts with a clean sort and search.
                key={isoDay(start)}
                kind={group.kind}
                rows={group.rows}
                weekStart={isoDay(start)}
                today={today}
                options={options}
                isAdmin={isAdmin}
                empty={group.empty}
              />
            </CardContent>
          </Card>
        ))}
      </div>
    </>
  );
}

export default function SchedulePage({ searchParams }: { searchParams: Search }) {
  return (
    <Suspense fallback={<Skeleton className="m-6 h-96" />}>
      <Schedule searchParams={searchParams} />
    </Suspense>
  );
}
