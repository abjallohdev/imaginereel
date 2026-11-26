import Link from "next/link";
import { Suspense } from "react";
import { ChevronLeft, ChevronRight, Plus } from "lucide-react";
import { LinkTabs } from "@/components/admin/link-tabs";
import { PageHeader } from "@/components/admin/page-header";
import { AvailabilityTable, TimeOffTable, type DayState } from "@/components/admin/tables/availability-tables";
import { ScheduleTable } from "@/components/admin/tables/schedule-table";
import { SetupNotice } from "@/components/studio/bits";
import { RecordDialog } from "@/components/studio/record-dialog";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { requireMember } from "@/lib/admin/auth";
import { readAll } from "@/lib/studio/data";
import { addDays, dayMonth, isoDay, onDay, parseDay, startOfWeek } from "@/lib/studio/dates";
import { words } from "@/components/studio/bits";
import type { Allocation, Crew, Equipment, Project, TimeOff } from "@/lib/studio/types";

type Search = Promise<{ week?: string; view?: string }>;

async function Schedule({ searchParams }: { searchParams: Search }) {
  const { supabase, role } = await requireMember();
  const isAdmin = role === "admin";
  const { week, view: asked } = await searchParams;
  const view = asked === "availability" || asked === "off" ? asked : "week";
  const start = startOfWeek(parseDay(week) ?? parseDay(isoDay(new Date()))!);
  const end = addDays(start, 7);
  // Availability looks a fortnight ahead.
  const horizon = addDays(start, 14);

  const [crew, kit, allocations, projects, timeOff] = await Promise.all([
    readAll<Crew>(supabase, "crew", "name"),
    readAll<Equipment>(supabase, "equipment", "name"),
    readAll<Allocation>(supabase, "allocations", "starts_at", (q) =>
      q.lt("starts_at", horizon.toISOString()).gt("ends_at", start.toISOString()),
    ),
    readAll<Project>(supabase, "projects", "name"),
    readAll<TimeOff>(supabase, "crew_time_off", "starts_on", (q) => q.gte("ends_on", isoDay(start))),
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
      rows: crew.rows.map((c) => ({ record: c, id: c.id, name: c.name, sub: c.job ?? "", state: c.active ? null : "unavailable", bookable: c.active, items: itemsFor("crew_id", c.id), off: timeOff.rows.filter((t) => t.crew_id === c.id).map((t) => [t.starts_on, t.ends_on] as [string, string]) })),
    },
    {
      title: "Equipment",
      kind: "equipment" as const,
      empty: "No equipment added yet.",
      rows: kit.rows.map((e) => ({ record: e, id: e.id, name: e.name, sub: e.category ?? "", state: e.condition === "available" ? null : e.condition, bookable: e.condition === "available", items: itemsFor("equipment_id", e.id), off: [] as [string, string][] })),
    },
  ];

  const crewOptions = { crew_id: crew.rows.map((c) => ({ value: c.id, label: c.name })) };
  const fortnight = Array.from({ length: 14 }, (_, i) => addDays(start, i));
  const crewName = new Map(crew.rows.map((c) => [c.id, c.name]));
  const availability = crew.rows
    .filter((c) => c.active)
    .map((c) => {
      const days: DayState[] = fortnight.map((d) => {
        const iso = isoDay(d);
        if (timeOff.rows.some((t) => t.crew_id === c.id && t.starts_on <= iso && t.ends_on >= iso)) return "off";
        return allocations.rows.some((a) => a.crew_id === c.id && onDay(a.starts_at, a.ends_at, d)) ? "booked" : "free";
      });
      return { id: c.id, name: c.name, job: c.job ?? "", days, free: days.filter((d) => d === "free").length };
    });
  const weekHref = (to: Date) => `/admin/schedule?week=${isoDay(to)}${view === "week" ? "" : `&view=${view}`}`;

  return (
    <>
      <PageHeader
        crumbs={[{ label: "Crew schedule" }]}
        title="Crew schedule"
        description={view === "off" ? "Leave, sickness and other days people can’t work." : `${view === "availability" ? "Two weeks from" : "Week of"} ${dayMonth(start)}. Times are GMT.`}
        actions={
          <>
            <RecordDialog name="allocation" preset={times(defaultDay)} options={options} trigger={<Button />}>
              <Plus />
              Assign
            </RecordDialog>
            <RecordDialog name="timeoff" preset={{ starts_on: defaultDay, ends_on: defaultDay }} options={crewOptions} trigger={<Button variant="outline" />}>
              <Plus />
              Time off
            </RecordDialog>
            <Link href={weekHref(addDays(start, -7))} aria-label="Previous week" className={buttonVariants({ variant: "outline", size: "icon" })}>
              <ChevronLeft />
            </Link>
            <Link href={view === "week" ? "/admin/schedule" : `/admin/schedule?view=${view}`} className={buttonVariants({ variant: "outline" })}>
              This week
            </Link>
            <Link href={weekHref(end)} aria-label="Next week" className={buttonVariants({ variant: "outline", size: "icon" })}>
              <ChevronRight />
            </Link>
          </>
        }
      />
      <div className="grid min-w-0 gap-4 p-4 md:p-6">
        <LinkTabs
          label="Schedule"
          value={view}
          items={[
            { value: "week", label: "Week", href: `/admin/schedule?week=${isoDay(start)}` },
            { value: "availability", label: "Availability", href: `/admin/schedule?week=${isoDay(start)}&view=availability` },
            { value: "off", label: "Time off", href: "/admin/schedule?view=off" },
          ]}
        />
        {view === "availability" ? (
          <Card className="min-w-0">
            <CardContent className="grid gap-3">
              <div className="overflow-x-auto">
                <AvailabilityTable key={isoDay(start)} rows={availability} days={fortnight.map(isoDay)} />
              </div>
              <p className="text-xs text-muted-foreground">Green is free, B is booked, Off is not available.</p>
            </CardContent>
          </Card>
        ) : view === "off" ? (
          <Card className="min-w-0">
            <CardContent>
              <TimeOffTable
                options={crewOptions}
                rows={timeOff.rows.map((t) => ({
                  id: t.id,
                  record: t,
                  who: crewName.get(t.crew_id) ?? "—",
                  from: t.starts_on,
                  fromLabel: dayMonth(t.starts_on),
                  toLabel: dayMonth(t.ends_on),
                  reason: words(t.reason),
                  note: t.note ?? "",
                }))}
              />
            </CardContent>
          </Card>
        ) : groups.map((group) => (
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
