import { Suspense } from "react";
import { Plus } from "lucide-react";
import { PageHeader } from "@/components/admin/page-header";
import { ProjectsTable } from "@/components/admin/tables/projects-table";
import { SetupNotice } from "@/components/studio/bits";
import { RecordDialog } from "@/components/studio/record-dialog";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { requireMember } from "@/lib/admin/auth";
import { readAll } from "@/lib/studio/data";
import { dayMonth, isoDay } from "@/lib/studio/dates";
import type { Deliverable, Project, Task } from "@/lib/studio/types";

const finished = (d: Deliverable) => d.status === "delivered" || d.status === "approved";

async function Projects() {
  const { supabase } = await requireMember();
  const [projects, deliverables, tasks] = await Promise.all([
    readAll<Project>(supabase, "projects", "name"),
    readAll<Deliverable>(supabase, "deliverables", "created_at"),
    readAll<Task>(supabase, "tasks", "created_at"),
  ]);
  if (projects.failed) return <SetupNotice />;

  const today = isoDay(new Date());
  const rank = { active: 0, planning: 1, on_hold: 2, completed: 3, cancelled: 4 };
  // Soonest deadline first within each status.
  const rows = [...projects.rows]
    .sort((a, b) => (a.due_date ?? "9999").localeCompare(b.due_date ?? "9999"))
    .map((p) => {
      const mine = tasks.rows.filter((t) => t.project_id === p.id);
      const owed = deliverables.rows.filter((d) => d.project_id === p.id);
      return {
        id: p.id,
        name: p.name,
        client: p.client_name ?? "",
        status: p.status,
        rank: rank[p.status],
        done: mine.filter((t) => t.status === "done").length,
        tasks: mine.length,
        sent: owed.filter(finished).length,
        deliverables: owed.length,
        late: owed.filter((d) => !finished(d) && d.due_date && d.due_date < today).length,
        due: p.due_date ?? "9999",
        dueLabel: p.due_date ? dayMonth(p.due_date) : "—",
      };
    });

  return (
    <>
      <PageHeader
        crumbs={[{ label: "Projects" }]}
        title="Projects"
        description="Progress, deadlines and what is owed to clients."
        actions={
          <RecordDialog name="project" trigger={<Button />}>
            <Plus />
            New project
          </RecordDialog>
        }
      />
      <div className="p-4 md:p-6">
        <Card>
          <CardContent>
            <ProjectsTable rows={rows} />
          </CardContent>
        </Card>
      </div>
    </>
  );
}

export default function ProjectsPage() {
  return (
    <Suspense fallback={<Skeleton className="m-6 h-96" />}>
      <Projects />
    </Suspense>
  );
}
