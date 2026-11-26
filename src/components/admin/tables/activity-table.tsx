"use client";

import { columnsFor, DataTable, type ServerPaging } from "@/components/data-table/data-table";

export type ActivityRow = { id: string; when: string; who: string; what: string; item: string; detail: string };

const column = columnsFor<ActivityRow>();

const columns = column.columns([
  column.accessor("when", { header: "When (GMT)", enableSorting: false }),
  column.accessor("who", { header: "Who", enableSorting: false, meta: { className: "max-w-48 truncate" } }),
  column.accessor("what", {
    header: "What",
    enableSorting: false,
    cell: ({ row: { original: r } }) => (
      <>
        <span className="block font-medium">{r.what}</span>
        <span className="block max-w-56 truncate text-xs text-muted-foreground">{r.item}</span>
      </>
    ),
  }),
  column.accessor("detail", {
    header: "Changes",
    enableSorting: false,
    meta: { className: "hidden max-w-md whitespace-normal text-xs md:table-cell" },
  }),
]);

export function ActivityTable({ rows, server }: { rows: ActivityRow[]; server: ServerPaging }) {
  return <DataTable columns={columns} data={rows} getRowId={(r) => r.id} server={server} empty="Nothing recorded yet." />;
}
