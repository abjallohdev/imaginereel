"use client";

import Link from "next/link";
import { Initials, StatusBadge } from "@/components/admin/lead-bits";
import { columnsFor, DataTable, type ServerPaging } from "@/components/data-table/data-table";
import { formatWhen, INTENT_LABELS, type Lead } from "@/lib/admin/leads";

const column = columnsFor<Lead>();

// Column ids are the database columns the server may sort by (see SORTABLE).
const columns = column.columns([
  column.accessor("name", {
    id: "name",
    header: "Name",
    cell: ({ row: { original: l } }) => (
      <span className="flex items-center gap-3">
        <Initials name={l.name} className="hidden sm:flex" />
        <span className="min-w-0">
          {/* The ::after stretches the link over the whole row. */}
          <Link href={`/admin/enquiries/${l.id}`} className="block max-w-44 truncate font-medium after:absolute after:inset-0 sm:max-w-64">
            {l.name}
          </Link>
          <span className="block max-w-40 truncate text-xs text-muted-foreground sm:max-w-64">{l.email || l.phone}</span>
          <span className="block text-xs text-muted-foreground sm:hidden">{INTENT_LABELS[l.intent]}</span>
        </span>
      </span>
    ),
  }),
  column.accessor("intent", {
    id: "intent",
    header: "Type",
    meta: { className: "hidden sm:table-cell" },
    cell: ({ row: { original: l } }) => (
      <>
        {INTENT_LABELS[l.intent]}
        {l.enquiry ? <span className="block text-xs text-muted-foreground">{l.enquiry}</span> : null}
      </>
    ),
  }),
  column.accessor("phone", {
    id: "phone",
    header: "Phone",
    enableSorting: false,
    meta: { className: "hidden lg:table-cell" },
    cell: (c) => c.getValue() || "—",
  }),
  column.accessor("created_at", {
    id: "created_at",
    header: "Received (GMT)",
    sortDescFirst: true,
    meta: { className: "hidden md:table-cell" },
    cell: (c) => formatWhen(c.getValue()),
  }),
  column.accessor("status", {
    id: "status",
    header: "Status",
    meta: { className: "text-right" },
    cell: (c) => <StatusBadge status={c.getValue()} />,
  }),
]);

export function EnquiriesTable({ rows, server }: { rows: Lead[]; server: ServerPaging }) {
  return <DataTable columns={columns} data={rows} getRowId={(l) => l.id} server={server} empty="No enquiries match." />;
}
