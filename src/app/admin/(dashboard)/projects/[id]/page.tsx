import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ExternalLink, Pencil, Plus } from "lucide-react";
import { z } from "zod";
import { LinkTabs } from "@/components/admin/link-tabs";
import { PageHeader } from "@/components/admin/page-header";
import { Empty, Tag, words } from "@/components/studio/bits";
import { PaperworkCard } from "@/components/studio/paperwork-card";
import { FileRow, FileUpload } from "@/components/studio/project-files";
import { StageSteps } from "@/components/studio/stage-steps";
import { TaskRow } from "@/components/studio/task-row";
import { RecordDialog } from "@/components/studio/record-dialog";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { requireMember } from "@/lib/admin/auth";
import { readAll } from "@/lib/studio/data";
import { dayMonth, isoDay, span } from "@/lib/studio/dates";
import { CURRENCIES } from "@/lib/studio/entities";
import { money, totals } from "@/lib/studio/money";
import { stageLabel, WORK_STAGES } from "@/lib/studio/pipeline";
import type { Agreement } from "@/lib/studio/legal";
import { agreementOptions } from "@/lib/studio/legal-data";
import type { Allocation, Booking, Client, Crew, Deliverable, Equipment, FinanceEntry, Project, ProjectFile, ProjectMember, Room, Task } from "@/lib/studio/types";

type Params = Promise<{ id: string }>;
type Search = Promise<{ tab?: string }>;

async function Detail({ params, searchParams }: { params: Params; searchParams: Search }) {
  const { supabase, role, user, can } = await requireMember();
  const isAdmin = can("admin");
  const seesMoney = can("money");
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();

  const { data } = await supabase.from("projects").select("*").eq("id", id).maybeSingle();
  if (!data) notFound();
  const project = data as Project;
  const mine = <T,>(table: string, order: string) => readAll<T>(supabase, table, order, (q) => q.eq("project_id", id));

  const [deliverables, tasks, bookings, allocations, rooms, crew, kit, finance, clients, members, files] = await Promise.all([
    mine<Deliverable>("deliverables", "due_date"),
    mine<Task>("tasks", "created_at"),
    mine<Booking>("bookings", "starts_at"),
    mine<Allocation>("allocations", "starts_at"),
    readAll<Room>(supabase, "rooms", "name"),
    readAll<Crew>(supabase, "crew", "name"),
    readAll<Equipment>(supabase, "equipment", "name"),
    // Staff are never sent money, and the database would refuse them anyway.
    seesMoney ? mine<FinanceEntry>("finance_entries", "entry_date") : { rows: [] as FinanceEntry[], failed: false },
    readAll<Client>(supabase, "clients", "name"),
    mine<ProjectMember>("project_members", "created_at"),
    mine<ProjectFile>("project_files", "created_at"),
  ]);

  const today = isoDay(new Date());
  // The team and files tables arrive with 010-production.sql.
  const ready = !members.failed && !files.failed;
  const tabs = [
    { value: "overview", label: "Overview" },
    { value: "workflow", label: "Workflow" },
    { value: "files", label: "Files" },
    { value: "schedule", label: "Schedule" },
    { value: "paperwork", label: "Paperwork" },
    ...(seesMoney ? [{ value: "money", label: "Money" }] : []),
  ];
  const asked = (await searchParams).tab;
  const view = tabs.some((t) => t.value === asked) ? asked! : "overview";
  const parent = { project_id: id };
  const [paperwork, lists] = await Promise.all([mine<Agreement>("agreements", "title"), agreementOptions(supabase, role)]);
  const client = clients.rows.find((c) => c.id === project.client_id);
  const crewName = new Map(crew.rows.map((c) => [c.id, c.name]));
  const crewOptions = crew.rows.filter((c) => c.active).map((c) => ({ value: c.id, label: c.name }));
  // Someone who has since left the active list must still show in a record that names them.
  const withCurrent = (current?: string | null) =>
    current && !crewOptions.some((o) => o.value === current)
      ? [...crewOptions, { value: current, label: crewName.get(current) ?? "Former crew member" }]
      : crewOptions;
  const projectOptions = {
    client_id: clients.rows.map((c) => ({ value: c.id, label: c.name })),
    manager_id: withCurrent(project.manager_id),
  };
  const owner = (t: Task) => (t.crew_id ? (crewName.get(t.crew_id) ?? null) : t.assignee);
  const stageGroups = [
    ...WORK_STAGES.map((s) => ({ value: s.value as string, label: s.label })),
    { value: "", label: "No particular stage" },
  ].map((s) => ({
    ...s,
    tasks: tasks.rows.filter((t) => (t.stage ?? "") === s.value),
    files: files.rows.filter((f) => (f.stage ?? "") === s.value),
  }));
  const mayRemove = (f: ProjectFile) => isAdmin || (can("work") && f.uploaded_by === user.id);
  const notReady = <p className="text-muted-foreground">Run supabase/010-production.sql in the Supabase SQL editor to use this.</p>;
  const names = new Map<string, string>([...crew.rows, ...kit.rows, ...rooms.rows].map((r) => [r.id, r.name]));
  const money_ = CURRENCIES.map((currency) => ({ currency, entries: finance.rows.filter((e) => e.currency === currency) })).filter((c) => c.entries.length);

  return (
    <>
      <PageHeader
        crumbs={[{ label: "Projects", href: "/admin/projects" }, { label: project.name }]}
        title={project.name}
        description={[
          project.reference,
          client?.name,
          stageLabel(project.stage),
          project.on_hold ? "On hold" : null,
          project.service ? words(project.service) : null,
          project.due_date ? `Due ${dayMonth(project.due_date)}` : null,
        ].filter(Boolean).join(" · ")}
        actions={
          <>
            {client ? (
              <Link href={`/admin/clients/${client.id}`} className={buttonVariants({ variant: "ghost" })}>
                View client
              </Link>
            ) : null}
            <RecordDialog name="project" record={project} options={projectOptions} canDelete={isAdmin} trigger={<Button variant="outline" />}>
              <Pencil />
              Edit project
            </RecordDialog>
          </>
        }
      />
      <div className="grid min-w-0 gap-4 p-4 md:p-6">
        <StageSteps id={id} stage={project.stage} />

        <LinkTabs
          label="Project"
          value={view}
          items={tabs.map((t) => ({ ...t, href: t.value === "overview" ? `/admin/projects/${id}` : `/admin/projects/${id}?tab=${t.value}` }))}
        />

        {view === "overview" ? (
          <div className="grid items-start gap-4 lg:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle>Brief</CardTitle>
              </CardHeader>
              <CardContent className="grid gap-4">
                {project.description ? (
                  <p className="break-words whitespace-pre-wrap">{project.description}</p>
                ) : (
                  <Empty
                    action={
                      <RecordDialog name="project" record={project} options={projectOptions} trigger={<Button size="sm" />}>
                        <Pencil />
                        Write the brief
                      </RecordDialog>
                    }
                  >
                    No brief yet. Say what the client wants and what success looks like.
                  </Empty>
                )}
                {project.objectives ? (
                  <div>
                    <h3 className="text-xs font-medium text-muted-foreground">Objectives</h3>
                    <p className="break-words whitespace-pre-wrap">{project.objectives}</p>
                  </div>
                ) : null}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Team</CardTitle>
                <CardDescription>
                  {project.manager_id ? `Managed by ${crewName.get(project.manager_id) ?? "—"}` : "No project manager yet"}
                </CardDescription>
                {ready ? (
                  <CardAction>
                    <RecordDialog name="member" parent={parent} options={{ crew_id: crewOptions }} trigger={<Button size="sm" variant="outline" />}>
                      <Plus />
                      Add
                    </RecordDialog>
                  </CardAction>
                ) : null}
              </CardHeader>
              <CardContent className="divide-y">
                {!ready ? notReady : members.rows.length === 0 ? (
                  <Empty
                    action={
                      <RecordDialog name="member" parent={parent} options={{ crew_id: crewOptions }} trigger={<Button size="sm" />}>
                        <Plus />
                        Add someone
                      </RecordDialog>
                    }
                  >
                    No one is on this project yet.
                  </Empty>
                ) : members.rows.map((m) => (
                  <div key={m.id} className="flex items-center gap-2 py-2.5">
                    <div className="min-w-0 flex-1">
                      <p className="font-medium break-words">{crewName.get(m.crew_id) ?? "—"}</p>
                      {m.role ? <p className="text-xs text-muted-foreground">{m.role}</p> : null}
                    </div>
                    <RecordDialog name="member" record={m} options={{ crew_id: withCurrent(m.crew_id) }} canDelete trigger={<Button size="icon-sm" variant="ghost" aria-label={`Edit ${crewName.get(m.crew_id)}`} />}>
                      <Pencil />
                    </RecordDialog>
                  </div>
                ))}
              </CardContent>
            </Card>

        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Client deliverables</CardTitle>
            <CardDescription>What the client receives, and when</CardDescription>
            <CardAction>
              <RecordDialog name="deliverable" parent={parent} trigger={<Button size="sm" variant="outline" />}>
                <Plus />
                Add
              </RecordDialog>
            </CardAction>
          </CardHeader>
          <CardContent className="divide-y">
            {deliverables.rows.length === 0 ? (
              <Empty
                action={
                  <RecordDialog name="deliverable" parent={parent} trigger={<Button size="sm" />}>
                    <Plus />
                    Add a deliverable
                  </RecordDialog>
                }
              >
                List what the client receives, so nothing is missed.
              </Empty>
            ) : deliverables.rows.map((d) => {
              const late = d.due_date && d.due_date < today && d.status !== "delivered" && d.status !== "approved";
              return (
                <div key={d.id} className="flex flex-wrap items-center gap-2 py-3">
                  <div className="min-w-0 flex-1">
                    <p className="font-medium break-words">{d.title}</p>
                    <p className={`text-xs ${late ? "text-destructive" : "text-muted-foreground"}`}>
                      {d.due_date ? `${late ? "Overdue: " : "Due "}${dayMonth(d.due_date)}` : "No due date"}
                    </p>
                  </div>
                  {d.link ? (
                    <a href={d.link} target="_blank" rel="noopener noreferrer" aria-label={`Open files for ${d.title}`} className="text-muted-foreground hover:text-foreground">
                      <ExternalLink className="size-4" />
                    </a>
                  ) : null}
                  <Tag value={d.status} />
                  <RecordDialog name="deliverable" record={d} canDelete={isAdmin} trigger={<Button size="icon-sm" variant="ghost" aria-label={`Edit ${d.title}`} />}>
                    <Pencil />
                  </RecordDialog>
                </div>
              );
            })}
          </CardContent>
        </Card>
          </div>
        ) : null}

        {view === "workflow" ? (
          <div className="grid gap-4">
            <p className="text-sm text-muted-foreground">
              {tasks.rows.filter((t) => t.status === "done").length} of {tasks.rows.length} tasks done
            </p>
            <div className="grid items-start gap-4 lg:grid-cols-2">
              {stageGroups.map((group) => (
                <Card key={group.value || "none"} className={group.value === project.stage ? "ring-2 ring-(--gold)" : undefined}>
                  <CardHeader>
                    <CardTitle>{group.label}</CardTitle>
                    <CardDescription>
                      {group.value === project.stage ? "Current stage · " : ""}
                      {group.tasks.length ? `${group.tasks.filter((t) => t.status === "done").length} of ${group.tasks.length} done` : "No tasks"}
                    </CardDescription>
                    <CardAction>
                      <RecordDialog
                        name="task"
                        parent={parent}
                        preset={{ stage: group.value }}
                        options={{ crew_id: crewOptions }}
                        trigger={<Button size="sm" variant="outline" aria-label={`Add a task to ${group.label}`} />}
                      >
                        <Plus />
                        Task
                      </RecordDialog>
                    </CardAction>
                  </CardHeader>
                  {group.tasks.length + group.files.length ? (
                    <CardContent className="divide-y">
                      {group.tasks.map((t) => (
                        <TaskRow key={t.id} task={t} owner={owner(t)} today={today} crew={withCurrent(t.crew_id)} canDelete={isAdmin} />
                      ))}
                      {group.files.map((f) => (
                        <FileRow key={f.id} file={f} canRemove={mayRemove(f)} />
                      ))}
                    </CardContent>
                  ) : null}
                </Card>
              ))}
            </div>
          </div>
        ) : null}

        {view === "files" ? (
          ready ? (
            <Card>
              <CardHeader>
                <CardTitle>Files and links</CardTitle>
                <CardDescription>
                  Everyone on staff can see these. Keep contracts and releases under Paperwork.
                </CardDescription>
                <CardAction>
                  <RecordDialog name="projectlink" parent={parent} trigger={<Button size="sm" variant="outline" />}>
                    <Plus />
                    Add link
                  </RecordDialog>
                </CardAction>
              </CardHeader>
              <CardContent className="grid gap-4">
                <FileUpload projectId={id} />
                <div className="divide-y">
                  {files.rows.length === 0 ? <Empty>Nothing added yet.</Empty> : [...files.rows].reverse().map((f) => (
                    <FileRow key={f.id} file={f} canRemove={mayRemove(f)} showStage />
                  ))}
                </div>
              </CardContent>
            </Card>
          ) : (
            notReady
          )
        ) : null}

        {view === "schedule" ? (
        <Card>
          <CardHeader>
            <CardTitle>Schedule</CardTitle>
            <CardDescription>Rooms, crew and equipment booked to this project</CardDescription>
          </CardHeader>
          <CardContent className="divide-y">
            {bookings.rows.length + allocations.rows.length === 0 ? (
              <Empty
                action={
                  <div className="flex flex-wrap justify-center gap-2">
                    <Link href="/admin/calendar" className={buttonVariants({ size: "sm", variant: "outline" })}>
                      Studio calendar
                    </Link>
                    <Link href="/admin/schedule" className={buttonVariants({ size: "sm", variant: "outline" })}>
                      Crew schedule
                    </Link>
                  </div>
                }
              >
                Pick this project when you book a room or assign crew and kit.
              </Empty>
            ) : [
              ...bookings.rows.filter((b) => b.status !== "cancelled").map((b) => ({ id: b.id, who: names.get(b.room_id), what: "Room", starts: b.starts_at, ends: b.ends_at })),
              ...allocations.rows.map((a) => ({ id: a.id, who: names.get((a.crew_id ?? a.equipment_id)!), what: a.crew_id ? "Crew" : "Equipment", starts: a.starts_at, ends: a.ends_at })),
            ].sort((a, b) => a.starts.localeCompare(b.starts)).map((item) => (
              <div key={item.id} className="py-3">
                <p className="font-medium">{item.who}</p>
                <p className="text-xs text-muted-foreground">
                  {item.what} · {dayMonth(item.starts)} · {span(item.starts, item.ends)}
                </p>
              </div>
            ))}
          </CardContent>
        </Card>
        ) : null}

        {view === "paperwork" ? (
          <>
        {paperwork.failed ? (
          <p className="text-muted-foreground">Run 008-legal.sql to track contracts and releases.</p>
        ) : (
          <PaperworkCard rows={paperwork.rows} today={today} options={lists.options} preset={{ project_id: id, client_id: project.client_id ?? "" }} />
        )}
          </>
        ) : null}

        {view === "money" && seesMoney ? (
          <div className="grid items-start gap-4">
            {client ? (
              <div className="flex flex-wrap gap-2">
                <Link href={`/admin/billing/new?kind=quote&project=${id}`} className={buttonVariants({ variant: "outline" })}>
                  New quote
                </Link>
                <Link href={`/admin/billing/new?kind=invoice&project=${id}`} className={buttonVariants({ variant: "outline" })}>
                  New invoice
                </Link>
              </div>
            ) : (
              <p className="text-sm text-muted-foreground">Add a client to this project to quote or invoice it.</p>
            )}
          <Card>
            <CardHeader>
              <CardTitle>Budget and money</CardTitle>
              <CardDescription>Only admins and finance see this</CardDescription>
              <CardAction>
                <RecordDialog
                  name="finance"
                  preset={{ project_id: id, kind: "budget", entry_date: today }}
                  options={{ project_id: [{ value: id, label: project.name }], booking_id: bookings.rows.map((b) => ({ value: b.id, label: `${b.client_name}, ${b.starts_at.slice(0, 10)}` })) }}
                  trigger={<Button size="sm" variant="outline" />}
                >
                  <Plus />
                  Add
                </RecordDialog>
              </CardAction>
            </CardHeader>
            <CardContent className="grid gap-4">
              {money_.length === 0 ? <Empty>No budget or payments yet.</Empty> : money_.map(({ currency, entries }) => {
                const t = totals(entries);
                const used = t.budget ? Math.round((t.spent / t.budget) * 100) : null;
                return (
                  <div key={currency} className="grid gap-2 rounded-lg border p-3">
                    <dl className="grid grid-cols-2 gap-3 text-sm sm:grid-cols-3">
                      {([["Budget", t.budget], ["Spent", t.spent], ["Agreed fee", t.agreed], ["Received", t.received], ["Outstanding", t.outstanding], ["Net", t.net]] as const).map(([label, value]) => (
                        <div key={label}>
                          <dt className="text-xs text-muted-foreground">{label}</dt>
                          <dd className={`font-medium tabular-nums ${value < 0 ? "text-destructive" : ""}`}>{money(value, currency)}</dd>
                        </div>
                      ))}
                    </dl>
                    {used !== null ? (
                      <div className="grid gap-1">
                        <span className="h-2 overflow-hidden rounded-full bg-muted">
                          <span className={`block h-full rounded-full ${used > 100 ? "bg-destructive" : "bg-(--gold)"}`} style={{ width: `${Math.min(used, 100)}%` }} />
                        </span>
                        <p className={`text-xs ${used > 100 ? "text-destructive" : "text-muted-foreground"}`}>{used}% of budget spent</p>
                      </div>
                    ) : null}
                  </div>
                );
              })}
              <a href="/admin/finance" className="text-sm font-medium underline underline-offset-4">All entries in Finance</a>
            </CardContent>
          </Card>
          </div>
        ) : null}
      </div>
    </>
  );
}

export default function ProjectPage({ params, searchParams }: { params: Params; searchParams: Search }) {
  return (
    <Suspense fallback={<Skeleton className="m-6 h-96" />}>
      <Detail params={params} searchParams={searchParams} />
    </Suspense>
  );
}
