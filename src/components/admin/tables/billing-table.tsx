"use client";

import Link from "next/link";
import { columnsFor, DataTable } from "@/components/data-table/data-table";
import { Tag } from "@/components/studio/bits";

export type BillingRow = {
  id: string;
  number: string;
  client: string;
  date: string;
  dateLabel: string;
  dueLabel: string;
  due: string;
  totalKey: string;
  total: string;
  balance: string;
  state: string;
};

const column = columnsFor<BillingRow>();

const columns = column.columns([
  column.accessor((r) => `${r.number} ${r.client}`, {
    id: "number",
    header: "Number",
    sortFn: "alphanumeric",
    cell: ({ row: { original: r } }) => (
      <>
        <Link href={`/admin/billing/${r.id}`} className="block font-medium after:absolute after:inset-0">
          {r.number}
        </Link>
        <span className="block max-w-40 truncate text-xs text-muted-foreground">{r.client}</span>
      </>
    ),
  }),
  column.accessor("date", { header: "Date", sortFn: "basic", sortDescFirst: true, meta: { className: "hidden md:table-cell" }, cell: (c) => c.row.original.dateLabel }),
  column.accessor("due", { header: "Due", sortFn: "basic", meta: { className: "hidden lg:table-cell" }, cell: (c) => c.row.original.dueLabel }),
  column.accessor("totalKey", { id: "total", header: "Total", sortFn: "basic", sortDescFirst: true, enableGlobalFilter: false, meta: { className: "text-right tabular-nums" }, cell: (c) => c.row.original.total }),
  column.accessor("balance", { header: "Owing", enableSorting: false, enableGlobalFilter: false, meta: { className: "hidden text-right tabular-nums sm:table-cell" } }),
  column.accessor("state", { header: "Status", sortFn: "basic", meta: { className: "text-right" }, cell: (c) => <Tag value={c.getValue()} /> }),
]);

export function BillingTable({ rows, empty }: { rows: BillingRow[]; empty: string }) {
  return (
    <DataTable columns={columns} data={rows} getRowId={(r) => r.id} search="Search number or client" pageSize={20} initialSorting={[{ id: "date", desc: true }]} empty={empty} />
  );
}
