"use client";

import { useMemo } from "react";
import { Pencil } from "lucide-react";
import { columnsFor, DataTable } from "@/components/data-table/data-table";
import { RecordDialog } from "@/components/studio/record-dialog";
import { Button } from "@/components/ui/button";
import { shortDay } from "@/lib/studio/dates";
import type { Option } from "@/lib/studio/entities";

export type DayState = "free" | "booked" | "off";
export type AvailabilityRow = { id: string; name: string; job: string; days: DayState[]; free: number };

const LOOK: Record<DayState, { label: string; text: string; className: string }> = {
  free: { label: "Free", text: "", className: "bg-emerald-100 dark:bg-emerald-400/20" },
  booked: { label: "Booked", text: "B", className: "bg-primary text-primary-foreground" },
  off: { label: "Not available", text: "Off", className: "bg-rose-100 text-rose-900 dark:bg-rose-400/20 dark:text-rose-300" },
};

const availability = columnsFor<AvailabilityRow>();

/** Two weeks at a glance: who is free, booked or off. */
export function AvailabilityTable({ rows, days }: { rows: AvailabilityRow[]; days: string[] }) {
  const columns = useMemo(
    () =>
      availability.columns([
        availability.accessor((r) => `${r.name} ${r.job}`, {
          id: "name",
          header: "Name",
          sortFn: "alphanumeric",
          meta: { className: "w-36 whitespace-normal" },
          cell: ({ row: { original: r } }) => (
            <>
              <span className="block text-sm font-medium break-words">{r.name}</span>
              <span className="block text-muted-foreground">{r.job}</span>
            </>
          ),
        }),
        availability.accessor("free", { header: "Free days", sortFn: "basic", sortDescFirst: true, enableGlobalFilter: false, meta: { className: "w-20 text-center" } }),
        ...days.map((day, i) =>
          availability.display({
            id: day,
            header: () => <span className="block text-center leading-tight">{shortDay(`${day}T00:00:00Z`)}</span>,
            meta: { className: "px-0.5 text-center whitespace-normal" },
            cell: ({ row: { original: r } }) => {
              const look = LOOK[r.days[i]];
              return (
                <span role="img" aria-label={`${r.name}, ${day}: ${look.label}`} title={look.label} className={`grid h-8 place-items-center rounded-md text-[10px] font-medium ${look.className}`}>
                  {look.text}
                </span>
              );
            },
          }),
        ),
      ]),
    [days],
  );
  return <DataTable columns={columns} data={rows} getRowId={(r) => r.id} search="Search crew" initialSorting={[{ id: "name", desc: false }]} empty="No crew added yet." className="min-w-[860px] table-fixed text-xs" />;
}

export type TimeOffRow = { id: string; record: { id: string }; who: string; from: string; fromLabel: string; toLabel: string; reason: string; note: string };

const off = columnsFor<TimeOffRow>();

export function TimeOffTable({ rows, options }: { rows: TimeOffRow[]; options: Record<string, Option[]> }) {
  const columns = useMemo(
    () =>
      off.columns([
        off.accessor("who", {
          header: "Person",
          sortFn: "alphanumeric",
          cell: ({ row: { original: r } }) => (
            <>
              <span className="block font-medium">{r.who}</span>
              <span className="block max-w-56 truncate text-xs text-muted-foreground">{r.note}</span>
            </>
          ),
        }),
        off.accessor("from", { header: "From", sortFn: "basic", cell: (c) => c.row.original.fromLabel }),
        off.accessor("toLabel", { header: "To", enableSorting: false }),
        off.accessor("reason", { header: "Reason", sortFn: "basic", meta: { className: "hidden sm:table-cell" } }),
        off.display({
          id: "edit",
          header: () => <span className="sr-only">Edit</span>,
          meta: { className: "text-right" },
          cell: ({ row: { original: r } }) => (
            <RecordDialog name="timeoff" record={r.record} options={options} canDelete trigger={<Button size="icon-sm" variant="ghost" aria-label={`Edit time off for ${r.who}`} />}>
              <Pencil />
            </RecordDialog>
          ),
        }),
      ]),
    [options],
  );
  return <DataTable columns={columns} data={rows} getRowId={(r) => r.id} search="Search people" pageSize={15} initialSorting={[{ id: "from", desc: false }]} empty="No upcoming time off." />;
}
