"use client";

import { Plus } from "lucide-react";
import { RecordDialog } from "@/components/studio/record-dialog";
import { Button } from "@/components/ui/button";
import Link from "next/link";
import { columnsFor, DataTable } from "@/components/data-table/data-table";

export type ClientRow = {
  id: string;
  name: string;
  contact: string;
  source: string;
  projects: number;
  won: number;
  /** "SLE 5,000 · USD 200", admins only. */
  received: string | null;
};

const column = columnsFor<ClientRow>();

const base = [
  column.accessor("name", {
    header: "Client",
    sortFn: "alphanumeric",
    cell: ({ row: { original: c } }) => (
      <>
        <Link href={`/admin/clients/${c.id}`} className="block max-w-52 truncate font-medium after:absolute after:inset-0">
          {c.name}
        </Link>
        <span className="block max-w-52 truncate text-xs text-muted-foreground">{c.contact}</span>
      </>
    ),
  }),
  column.accessor("source", { header: "Found you via", sortFn: "alphanumeric", meta: { className: "hidden md:table-cell" } }),
  column.accessor("projects", { header: "Projects", sortFn: "basic", sortDescFirst: true, meta: { className: "hidden sm:table-cell" } }),
  column.accessor("won", { header: "Won", sortFn: "basic", sortDescFirst: true }),
];

const withMoney = column.columns([
  ...base,
  column.accessor((c) => c.received ?? "", {
    id: "received",
    header: "Received",
    enableSorting: false,
    meta: { className: "hidden text-right tabular-nums lg:table-cell" },
    cell: (c) => c.getValue() || "—",
  }),
]);
const withoutMoney = column.columns(base);

export function ClientsTable({ rows, money }: { rows: ClientRow[]; money: boolean }) {
  return (
    <DataTable
      columns={money ? withMoney : withoutMoney}
      data={rows}
      getRowId={(c) => c.id}
      search="Search clients"
      pageSize={20}
      initialSorting={[{ id: "name", desc: false }]}
      empty={
        rows.length === 0 ? (
          <span className="grid justify-items-center gap-3">
            No clients yet. Add one, or turn an enquiry into a client.
            <RecordDialog name="client" trigger={<Button size="sm" />}>
              <Plus />
              New client
            </RecordDialog>
          </span>
        ) : (
          "No clients match."
        )
      }
    />
  );
}
