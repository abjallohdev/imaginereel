import { Suspense } from "react";
import { Plus } from "lucide-react";
import { LinkTabs } from "@/components/admin/link-tabs";
import { PhoneList } from "@/components/admin/phone-list";
import { PageHeader } from "@/components/admin/page-header";
import { ProjectsTable } from "@/components/admin/tables/projects-table";
import { Empty, SetupNotice } from "@/components/studio/bits";
import { Board } from "@/components/studio/board";
import { ProjectCalendar, type Milestone } from "@/components/studio/project-calendar";
import { RecordDialog } from "@/components/studio/record-dialog";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { requireMember } from "@/lib/admin/auth";
import { readAll } from "@/lib/studio/data";
import { dayMonth, isoDay } from "@/lib/studio/dates";
import { stageRank } from "@/lib/studio/pipeline";
import type { Client, Crew, Deliverable, Project, Task } from "@/lib/studio/types";

const VIEWS = ["board", "list", "calendar"] as const;
type Search = Promise<{ view?: string; month?: string }>;

const finished = (d: Deliverable) => d.status === "delivered" || d.status === "approved";

async function Projects({ searchParams }: { searchParams: Search }) {
  const { supabase } = await requireMember();
  const params = await searchParams;
  const view = VIEWS.find((v) => v === params.view) ?? "board";

  const [projects, deliverables, tasks, clients, crew] = await Promise.all([
    readAll<Project>(supabase, "projects", "name"),
    readAll<Deliverable>(supabase, "deliverables", "created_at"),
    readAll<Task>(supabase, "tasks", "created_at"),
    readAll<Client>(supabase, "clients", "name"),
    readAll<Crew>(supabase, "crew", "name"),
  ]);
  // No clients table means 005-crm.sql hasn't been run, and stages don't exist yet.
  if (projects.failed || clients.failed) return <SetupNotice />;

  const today = isoDay(new Date());
  const month = /^\d{4}-(0[1-9]|1[0-2])$/.test(params.month ?? "") ? params.month! : today.slice(0, 7);
  const clientName = new Map(clients.rows.map((c) => [c.id, c.name]));
  const nameOf = (p: Project) => (p.client_id ? (clientName.get(p.client_id) ?? "") : "");
  const options = {
    client_id: clients.rows.map((c) => ({ value: c.id, label: c.name })),
    manager_id: crew.rows.filter((c) => c.active).map((c) => ({ value: c.id, label: c.name })),
  };
  // Once the work is handed over or the job is lost, a past date is no longer "late".
  const open = (p: Project) => !["delivered", "paid", "lost"].includes(p.stage);
  // Soonest deadline first.
  const sorted = [...projects.rows].sort((a, b) => (a.due_date ?? "9999").localeCompare(b.due_date ?? "9999"));

  let body: React.ReactNode;
  if (projects.rows.length === 0) {
    body = (
      <Card>
        <CardContent>
          <Empty
            action={
              <RecordDialog name="project" options={options} trigger={<Button />}>
                <Plus />
                New project
              </RecordDialog>
            }
          >
            No projects yet. Start one here, or turn an enquiry into a client and project.
          </Empty>
        </CardContent>
      </Card>
    );
  } else if (view === "board") {
    const board = (
      <Board
        cards={sorted.map((p) => ({
          id: p.id,
          name: p.name,
          client: nameOf(p),
          reference: p.reference ?? null,
          stage: p.stage,
          onHold: p.on_hold,
          due: p.due_date ? dayMonth(p.due_date) : null,
          late: Boolean(p.due_date && p.due_date < today && open(p)),
        }))}
      />
    );
    // Nobody asked for a view: on a phone, hold the board back while the list is fetched.
    body = params.view ? (
      board
    ) : (
      <div className="min-w-0 max-md:invisible">
        <PhoneList />
        {board}
      </div>
    );
  } else if (view === "calendar") {
    const live = projects.rows.filter((p) => p.stage !== "lost");
    const byId = new Map(live.map((p) => [p.id, p]));
    const milestones: Milestone[] = [
      ...live.flatMap((p) => (p.start_date ? [{ date: p.start_date, label: p.name, projectId: p.id, kind: "start" as const }] : [])),
      ...live.flatMap((p) => (p.due_date ? [{ date: p.due_date, label: p.name, projectId: p.id, kind: "due" as const }] : [])),
      ...deliverables.rows.flatMap((d) => {
        const project = byId.get(d.project_id);
        return project && d.due_date
          ? [{ date: d.due_date, label: `${d.title} · ${project.name}`, projectId: project.id, kind: "deliverable" as const }]
          : [];
      }),
    ];
    body = <ProjectCalendar month={month} today={today} milestones={milestones} />;
  } else {
    const rows = sorted.map((p) => {
      const mine = tasks.rows.filter((t) => t.project_id === p.id);
      const owed = deliverables.rows.filter((d) => d.project_id === p.id);
      return {
        id: p.id,
        name: p.name,
        reference: p.reference ?? "",
        client: nameOf(p),
        status: p.stage,
        rank: stageRank(p.stage),
        done: mine.filter((t) => t.status === "done").length,
        tasks: mine.length,
        sent: owed.filter(finished).length,
        deliverables: owed.length,
        late: owed.filter((d) => !finished(d) && d.due_date && d.due_date < today).length,
        due: p.due_date ?? "9999",
        dueLabel: p.due_date ? dayMonth(p.due_date) : "—",
      };
    });
    body = (
      <Card>
        <CardContent>
          <ProjectsTable rows={rows} />
        </CardContent>
      </Card>
    );
  }

  return (
    <>
      <PageHeader
        crumbs={[{ label: "Projects" }]}
        title="Projects"
        description="Every job, from first enquiry to payment."
        actions={
          <RecordDialog name="project" options={options} trigger={<Button />}>
            <Plus />
            New project
          </RecordDialog>
        }
      />
      <div className="grid min-w-0 gap-4 p-4 md:p-6">
        <LinkTabs
          label="View"
          value={view}
          items={[
            { value: "board", label: "Board", href: "/admin/projects?view=board" },
            { value: "list", label: "List", href: "/admin/projects?view=list" },
            { value: "calendar", label: "Calendar", href: "/admin/projects?view=calendar" },
          ]}
        />
        {body}
      </div>
    </>
  );
}

export default function ProjectsPage({ searchParams }: { searchParams: Search }) {
  return (
    <Suspense fallback={<Skeleton className="m-6 h-96" />}>
      <Projects searchParams={searchParams} />
    </Suspense>
  );
}
