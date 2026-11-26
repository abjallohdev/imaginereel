"use client";

import Link from "next/link";
import { columnsFor, DataTable } from "@/components/data-table/data-table";
import { Badge } from "@/components/ui/badge";

export type EventListRow = {
  id: string;
  title: string;
  startsAt: string;
  date: string;
  venue: string;
  popup: string;
  state: string;
};

const STYLE: Record<string, string> = {
  "On the website": "bg-emerald-100 text-emerald-900 dark:bg-emerald-400/15 dark:text-emerald-300",
  Queued: "bg-sky-100 text-sky-900 dark:bg-sky-400/15 dark:text-sky-300",
  Draft: "bg-amber-100 text-amber-900 dark:bg-amber-400/15 dark:text-amber-300",
  Ended: "bg-muted text-muted-foreground",
};

const column = columnsFor<EventListRow>();

const columns = column.columns([
  column.accessor("title", {
    header: "Event",
    sortFn: "alphanumeric",
    cell: ({ row: { original: e } }) => (
      <>
        <Link href={`/admin/events/${e.id}`} className="block font-medium after:absolute after:inset-0">
          {e.title}
        </Link>
        <span className="block text-xs text-muted-foreground">{e.date}</span>
      </>
    ),
  }),
  column.accessor("startsAt", {
    header: "Starts",
    sortFn: "basic",
    meta: { className: "hidden sm:table-cell" },
    cell: (c) => c.row.original.date,
  }),
  column.accessor("venue", { header: "Venue", sortFn: "alphanumeric", meta: { className: "hidden md:table-cell" } }),
  column.accessor("popup", { header: "Pop-up", sortFn: "basic", meta: { className: "hidden lg:table-cell" } }),
  column.accessor("state", {
    header: "Status",
    sortFn: "basic",
    meta: { className: "text-right" },
    cell: (c) => (
      <Badge variant="secondary" className={STYLE[c.getValue()]}>
        {c.getValue()}
      </Badge>
    ),
  }),
]);

export function EventsTable({ rows }: { rows: EventListRow[] }) {
  return (
    <DataTable
      columns={columns}
      data={rows}
      getRowId={(e) => e.id}
      search="Search events"
      pageSize={10}
      initialSorting={[{ id: "startsAt", desc: true }]}
      empty="No events yet. The website shows no event section."
    />
  );
}
