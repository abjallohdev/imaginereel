"use client";

import Link from "next/link";
import { Pencil } from "lucide-react";
import { columnsFor, DataTable } from "@/components/data-table/data-table";
import { Tag } from "@/components/studio/bits";
import { RecordDialog } from "@/components/studio/record-dialog";
import { Button } from "@/components/ui/button";
import type { Option } from "@/lib/studio/entities";
import type { Task } from "@/lib/studio/types";

export type TaskListRow = {
  task: Task;
  project: string;
  owner: string;
  stage: string;
  dueLabel: string;
  late: boolean;
};

const column = columnsFor<TaskListRow>();

export function TasksTable({ rows, crew, canDelete, empty }: { rows: TaskListRow[]; crew: Option[]; canDelete: boolean; empty: React.ReactNode }) {
  const columns = column.columns([
    column.accessor((r) => r.task.title, {
      id: "title",
      header: "Task",
      sortFn: "alphanumeric",
      cell: ({ row: { original: r } }) => (
        <>
          <span className="block max-w-56 truncate font-medium">{r.task.title}</span>
          <Link href={`/admin/projects/${r.task.project_id}?tab=workflow`} className="block max-w-56 truncate text-xs text-muted-foreground hover:underline">
            {r.project}
          </Link>
        </>
      ),
    }),
    column.accessor("stage", { header: "Stage", sortFn: "alphanumeric", meta: { className: "hidden lg:table-cell" } }),
    column.accessor("owner", { header: "Owner", sortFn: "alphanumeric", meta: { className: "hidden md:table-cell" } }),
    column.accessor((r) => r.task.due_date ?? "9999", {
      id: "due",
      header: "Due",
      sortFn: "basic",
      meta: { className: "hidden sm:table-cell" },
      cell: ({ row: { original: r } }) => <span className={r.late ? "text-destructive" : ""}>{r.dueLabel}</span>,
    }),
    column.accessor((r) => r.task.status, { id: "status", header: "Status", sortFn: "alphanumeric", cell: (c) => <Tag value={c.getValue()} /> }),
    column.display({
      id: "edit",
      meta: { className: "w-10 text-right" },
      cell: ({ row: { original: r } }) => (
        <RecordDialog
          name="task"
          record={r.task}
          // Keep whoever owns it in the list, even if they are no longer on the active crew.
          options={{
            crew_id:
              r.task.crew_id && !crew.some((c) => c.value === r.task.crew_id)
                ? [...crew, { value: r.task.crew_id, label: r.owner }]
                : crew,
          }}
          canDelete={canDelete}
          trigger={<Button variant="ghost" size="icon-sm" aria-label={`Edit ${r.task.title}`} />}
        >
          <Pencil />
        </RecordDialog>
      ),
    }),
  ]);
  return (
    <DataTable
      columns={columns}
      data={rows}
      getRowId={(r) => r.task.id}
      search="Search tasks, projects or people"
      pageSize={20}
      initialSorting={[{ id: "due", desc: false }]}
      empty={empty}
    />
  );
}
