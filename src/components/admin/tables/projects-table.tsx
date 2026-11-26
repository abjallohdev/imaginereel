"use client";

import Link from "next/link";
import { columnsFor, DataTable } from "@/components/data-table/data-table";
import { Tag } from "@/components/studio/bits";

export type ProjectListRow = {
  id: string;
  name: string;
  client: string;
  status: string;
  /** Active work sorts first. */
  rank: number;
  done: number;
  tasks: number;
  sent: number;
  deliverables: number;
  late: number;
  due: string;
  dueLabel: string;
};

const column = columnsFor<ProjectListRow>();

const columns = column.columns([
  column.accessor("name", {
    header: "Project",
    sortFn: "alphanumeric",
    cell: ({ row: { original: p } }) => (
      <>
        <Link href={`/admin/projects/${p.id}`} className="block max-w-52 truncate font-medium after:absolute after:inset-0">
          {p.name}
        </Link>
        <span className="block text-xs text-muted-foreground">{p.client}</span>
      </>
    ),
  }),
  column.accessor("client", { header: "Client", sortFn: "alphanumeric", meta: { className: "hidden lg:table-cell" } }),
  column.accessor((p) => (p.tasks ? p.done / p.tasks : -1), {
    id: "tasks",
    header: "Tasks",
    sortFn: "basic",
    meta: { className: "hidden md:table-cell" },
    cell: ({ row: { original: p } }) =>
      p.tasks ? (
        <span className="flex items-center gap-2">
          <span className="h-2 w-24 overflow-hidden rounded-full bg-muted">
            <span className="block h-full rounded-full bg-(--gold)" style={{ width: `${(p.done / p.tasks) * 100}%` }} />
          </span>
          <span className="text-xs tabular-nums">
            {p.done}/{p.tasks}
          </span>
        </span>
      ) : (
        "—"
      ),
  }),
  column.accessor("late", {
    header: "Deliverables",
    sortFn: "basic",
    sortDescFirst: true,
    meta: { className: "hidden md:table-cell" },
    cell: ({ row: { original: p } }) => (
      <>
        {p.deliverables ? `${p.sent} of ${p.deliverables} sent` : "—"}
        {p.late ? <span className="block text-xs text-destructive">{p.late} overdue</span> : null}
      </>
    ),
  }),
  column.accessor("due", {
    header: "Due",
    sortFn: "basic",
    meta: { className: "hidden sm:table-cell" },
    cell: (c) => c.row.original.dueLabel,
  }),
  column.accessor("rank", {
    id: "status",
    header: "Status",
    sortFn: "basic",
    meta: { className: "text-right" },
    cell: (c) => <Tag value={c.row.original.status} />,
  }),
]);

export function ProjectsTable({ rows }: { rows: ProjectListRow[] }) {
  return (
    <DataTable
      columns={columns}
      data={rows}
      getRowId={(p) => p.id}
      search="Search projects or clients"
      pageSize={15}
      initialSorting={[{ id: "status", desc: false }]}
      empty="No projects yet."
    />
  );
}
