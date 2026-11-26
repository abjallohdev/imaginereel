import Link from "next/link";
import { Suspense } from "react";
import { Plus } from "lucide-react";
import { PageHeader } from "@/components/admin/page-header";
import { Empty, SetupNotice, Tag } from "@/components/studio/bits";
import { RecordDialog } from "@/components/studio/record-dialog";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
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
  const rows = [...projects.rows].sort(
    (a, b) => rank[a.status] - rank[b.status] || (a.due_date ?? "9999").localeCompare(b.due_date ?? "9999"),
  );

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
            {rows.length === 0 ? (
              <Empty>No projects yet.</Empty>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Project</TableHead>
                    <TableHead className="hidden md:table-cell">Tasks</TableHead>
                    <TableHead className="hidden md:table-cell">Deliverables</TableHead>
                    <TableHead className="hidden sm:table-cell">Due</TableHead>
                    <TableHead className="text-right">Status</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {rows.map((p) => {
                    const mine = tasks.rows.filter((t) => t.project_id === p.id);
                    const done = mine.filter((t) => t.status === "done").length;
                    const owed = deliverables.rows.filter((d) => d.project_id === p.id);
                    const late = owed.filter((d) => !finished(d) && d.due_date && d.due_date < today).length;
                    return (
                      <TableRow key={p.id} className="relative">
                        <TableCell>
                          <Link href={`/admin/projects/${p.id}`} className="block max-w-52 truncate font-medium after:absolute after:inset-0">
                            {p.name}
                          </Link>
                          <span className="block text-xs text-muted-foreground">{p.client_name}</span>
                        </TableCell>
                        <TableCell className="hidden md:table-cell">
                          {mine.length ? (
                            <span className="flex items-center gap-2">
                              <span className="h-2 w-24 overflow-hidden rounded-full bg-muted">
                                <span className="block h-full rounded-full bg-(--gold)" style={{ width: `${(done / mine.length) * 100}%` }} />
                              </span>
                              <span className="text-xs tabular-nums">{done}/{mine.length}</span>
                            </span>
                          ) : "—"}
                        </TableCell>
                        <TableCell className="hidden md:table-cell">
                          {owed.length ? `${owed.filter(finished).length} of ${owed.length} sent` : "—"}
                          {late ? <span className="block text-xs text-destructive">{late} overdue</span> : null}
                        </TableCell>
                        <TableCell className="hidden sm:table-cell">{p.due_date ? dayMonth(p.due_date) : "—"}</TableCell>
                        <TableCell className="text-right"><Tag value={p.status} /></TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            )}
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
