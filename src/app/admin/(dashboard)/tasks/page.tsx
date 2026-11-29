import Link from "next/link";
import { Suspense } from "react";
import { LinkTabs } from "@/components/admin/link-tabs";
import { PageHeader } from "@/components/admin/page-header";
import { TasksTable } from "@/components/admin/tables/tasks-table";
import { SetupNotice } from "@/components/studio/bits";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { requireMember } from "@/lib/admin/auth";
import { readAll } from "@/lib/studio/data";
import { dayMonth, isoDay } from "@/lib/studio/dates";
import { stageLabel } from "@/lib/studio/pipeline";
import type { Crew, Project, Task } from "@/lib/studio/types";

type Search = Promise<Record<string, string | string[] | undefined>>;

const VIEWS = [
  { value: "open", label: "Open", empty: "Nothing to do." },
  { value: "mine", label: "Mine", empty: "No open tasks for you. Your crew record must carry your sign-in email." },
  { value: "overdue", label: "Overdue", empty: "Nothing is overdue." },
  { value: "done", label: "Done", empty: "Nothing finished yet." },
];

async function Tasks({ searchParams }: { searchParams: Search }) {
  const { supabase, user, can } = await requireMember();
  const asked = (await searchParams).tab;
  const view = VIEWS.find((v) => v.value === asked) ?? VIEWS[0];
  const [tasks, projects, crew] = await Promise.all([
    readAll<Task>(supabase, "tasks", "created_at"),
    readAll<Project>(supabase, "projects", "name"),
    readAll<Crew>(supabase, "crew", "name"),
  ]);
  if (tasks.failed || projects.failed) return <SetupNotice />;

  const today = isoDay(new Date());
  const projectById = new Map(projects.rows.map((p) => [p.id, p]));
  const crewName = new Map(crew.rows.map((c) => [c.id, c.name]));
  const email = user.email?.toLowerCase();
  const me = new Set(crew.rows.filter((c) => email && c.email?.toLowerCase() === email).map((c) => c.id));

  // Tasks on lost jobs are nobody's to do.
  const live = tasks.rows.filter((t) => projectById.get(t.project_id)?.stage !== "lost");
  const open = live.filter((t) => t.status !== "done");
  const sets: Record<string, Task[]> = {
    open,
    mine: open.filter((t) => t.crew_id && me.has(t.crew_id)),
    overdue: open.filter((t) => t.due_date && t.due_date < today),
    done: live.filter((t) => t.status === "done"),
  };

  const rows = sets[view.value].map((task) => {
    const project = projectById.get(task.project_id);
    return {
      task,
      project: [project?.reference, project?.name].filter(Boolean).join(" "),
      owner: (task.crew_id ? crewName.get(task.crew_id) : task.assignee) ?? "—",
      stage: task.stage ? stageLabel(task.stage) : "—",
      dueLabel: task.due_date ? dayMonth(task.due_date) : "—",
      late: Boolean(task.status !== "done" && task.due_date && task.due_date < today),
    };
  });

  return (
    <>
      <PageHeader crumbs={[{ label: "Tasks" }]} title="Tasks" description="Everything to do, across all projects. Add tasks from a project." />
      <div className="grid min-w-0 gap-4 p-4 md:p-6">
        <LinkTabs
          label="Which tasks"
          value={view.value}
          items={VIEWS.map((v) => ({
            value: v.value,
            label: `${v.label} (${sets[v.value].length})`,
            href: v.value === "open" ? "/admin/tasks" : `/admin/tasks?tab=${v.value}`,
          }))}
        />
        <Card className="min-w-0">
          <CardContent>
            <TasksTable
              rows={rows}
              crew={crew.rows.filter((c) => c.active).map((c) => ({ value: c.id, label: c.name }))}
              canDelete={can("admin")}
              empty={
                // Tasks are added from inside a project.
                view.value === "open" && live.length === 0 ? (
                  <>
                    No tasks yet.{" "}
                    <Link href="/admin/projects" className="font-medium underline underline-offset-4">
                      Open a project to add one
                    </Link>
                  </>
                ) : (
                  view.empty
                )
              }
            />
          </CardContent>
        </Card>
      </div>
    </>
  );
}

export default function TasksPage({ searchParams }: { searchParams: Search }) {
  return (
    <Suspense fallback={<Skeleton className="m-6 h-96" />}>
      <Tasks searchParams={searchParams} />
    </Suspense>
  );
}
