import Link from "next/link";
import { Suspense } from "react";
import { ChevronLeft, ChevronRight, Plus } from "lucide-react";
import { PageHeader } from "@/components/admin/page-header";
import { Empty, SetupNotice, Tag } from "@/components/studio/bits";
import { RecordDialog } from "@/components/studio/record-dialog";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { requireMember } from "@/lib/admin/auth";
import { readAll } from "@/lib/studio/data";
import { addDays, dayMonth, isoDay, onDay, parseDay, shortDay, span, startOfWeek } from "@/lib/studio/dates";
import type { Allocation, Crew, Equipment, Project } from "@/lib/studio/types";

type Search = Promise<{ week?: string }>;

async function Schedule({ searchParams }: { searchParams: Search }) {
  const { supabase, role } = await requireMember();
  const isAdmin = role === "admin";
  const { week } = await searchParams;
  const start = startOfWeek(parseDay(week) ?? parseDay(isoDay(new Date()))!);
  const end = addDays(start, 7);
  const days = Array.from({ length: 7 }, (_, i) => addDays(start, i));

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
  // An assigned person or item may since have been marked unavailable: still name it when editing.
  const optionsFor = (field: "crew_id" | "equipment_id", id: string, label: string) => ({
    ...options,
    [field]: options[field].some((o) => o.value === id) ? options[field] : [...options[field], { value: id, label }],
  });

  const groups = [
    {
      title: "Crew",
      field: "crew_id" as const,
      kind: "crew" as const,
      empty: "No crew added yet.",
      rows: crew.rows.map((c) => ({ record: c, id: c.id, name: c.name, sub: c.job, state: c.active ? null : "unavailable", bookable: c.active })),
    },
    {
      title: "Equipment",
      field: "equipment_id" as const,
      kind: "equipment" as const,
      empty: "No equipment added yet.",
      rows: kit.rows.map((e) => ({ record: e, id: e.id, name: e.name, sub: e.category, state: e.condition === "available" ? null : e.condition, bookable: e.condition === "available" })),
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
              {group.rows.length === 0 ? (
                <Empty>{group.empty}</Empty>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[760px] table-fixed border-collapse text-xs">
                    <thead>
                      <tr>
                        <th className="w-40 border-b p-2 text-left font-medium text-muted-foreground">Name</th>
                        {days.map((d) => (
                          <th key={d.toISOString()} className={`border-b p-2 text-left font-medium ${isoDay(d) === today ? "text-foreground" : "text-muted-foreground"}`}>
                            {shortDay(d)}
                            {isoDay(d) === today ? " · today" : ""}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {group.rows.map((row) => (
                        <tr key={row.id} className="align-top">
                          <th scope="row" className="border-b p-2 text-left font-normal">
                            <span className="block text-sm font-medium break-words">{row.name}</span>
                            <span className="block text-muted-foreground">{row.sub}</span>
                            {row.state ? <Tag value={row.state} /> : null}
                            {isAdmin ? (
                              <RecordDialog name={group.kind} record={row.record} canDelete trigger={<Button variant="link" size="xs" className="h-auto p-0" />}>
                                Edit
                              </RecordDialog>
                            ) : null}
                          </th>
                          {days.map((d) => {
                            const day = isoDay(d);
                            const items = allocations.rows.filter((a) => a[group.field] === row.id && onDay(a.starts_at, a.ends_at, d));
                            return (
                              <td key={day} className="border-b border-l p-1">
                                <div className="grid gap-1">
                                  {items.map((a) => (
                                    <RecordDialog
                                      key={a.id}
                                      name="allocation"
                                      record={a}
                                      canDelete={isAdmin}
                                      options={optionsFor(group.field, row.id, row.name)}
                                      trigger={<button type="button" className="grid cursor-pointer rounded-md bg-primary p-1.5 text-left text-primary-foreground" />}
                                    >
                                      <span className="font-medium">{span(a.starts_at, a.ends_at)}</span>
                                      <span className="truncate opacity-80">{a.note || (a.project_id ? projectName.get(a.project_id) : "")}</span>
                                    </RecordDialog>
                                  ))}
                                  {row.bookable ? (
                                    <RecordDialog
                                      name="allocation"
                                      preset={{ ...times(day), [group.field]: row.id }}
                                      options={options}
                                      trigger={<button type="button" aria-label={`Assign ${row.name} on ${shortDay(d)}`} className="h-6 cursor-pointer rounded-md border border-dashed text-muted-foreground opacity-50 hover:opacity-100" />}
                                    >
                                      +
                                    </RecordDialog>
                                  ) : null}
                                </div>
                              </td>
                            );
                          })}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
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
