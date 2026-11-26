"use client";

import Link from "next/link";
import { useMemo } from "react";
import { LogOut, Pencil } from "lucide-react";
import { columnsFor, DataTable } from "@/components/data-table/data-table";
import { Tag } from "@/components/studio/bits";
import { CheckIn } from "@/components/studio/check-in";
import { RecordDialog } from "@/components/studio/record-dialog";
import { Button } from "@/components/ui/button";
import type { Option, Values } from "@/lib/studio/entities";

export type GearRow = {
  id: string;
  name: string;
  category: string;
  serial: string;
  state: string;
  holder: string;
  due: string;
  dueLabel: string;
  loanId: string | null;
};

const gear = columnsFor<GearRow>();

export function GearTable({ rows, options, preset }: { rows: GearRow[]; options: Record<string, Option[]>; preset: Values }) {
  const columns = useMemo(
    () =>
      gear.columns([
        gear.accessor((r) => `${r.name} ${r.serial}`, {
          id: "name",
          header: "Item",
          sortFn: "alphanumeric",
          cell: ({ row: { original: r } }) => (
            <>
              <Link href={`/admin/equipment/${r.id}`} className="block max-w-48 truncate font-medium hover:underline">
                {r.name}
              </Link>
              <span className="block max-w-48 truncate text-xs text-muted-foreground">{r.serial}</span>
            </>
          ),
        }),
        gear.accessor("category", { header: "Category", sortFn: "alphanumeric", meta: { className: "hidden lg:table-cell" } }),
        gear.accessor("state", { header: "Status", sortFn: "basic", cell: (c) => <Tag value={c.getValue()} /> }),
        gear.accessor("holder", { header: "With", sortFn: "alphanumeric", meta: { className: "hidden md:table-cell" }, cell: (c) => c.getValue() || "—" }),
        gear.accessor("due", { header: "Due back", sortFn: "basic", meta: { className: "hidden md:table-cell" }, cell: (c) => c.row.original.dueLabel }),
        gear.display({
          id: "act",
          header: () => <span className="sr-only">Actions</span>,
          meta: { className: "text-right" },
          cell: ({ row: { original: r } }) =>
            r.loanId ? (
              <CheckIn loanId={r.loanId} item={r.name} />
            ) : r.state === "available" ? (
              <RecordDialog name="loan" preset={{ ...preset, equipment_id: r.id }} options={options} trigger={<Button size="sm" aria-label={`Check out ${r.name}`} />}>
                <LogOut />
                Check out
              </RecordDialog>
            ) : null,
        }),
      ]),
    [options, preset],
  );
  return (
    <DataTable columns={columns} data={rows} getRowId={(r) => r.id} search="Search item, serial or holder" pageSize={20} initialSorting={[{ id: "name", desc: false }]} empty="No equipment yet." />
  );
}

export type JobRow = {
  id: string;
  record: { id: string };
  item: string;
  itemId: string;
  kind: string;
  description: string;
  started: string;
  startedLabel: string;
  finishedLabel: string;
  open: boolean;
};

const job = columnsFor<JobRow>();

export function MaintenanceTable({ rows, options, canDelete, showItem = true }: { rows: JobRow[]; options: Record<string, Option[]>; canDelete: boolean; showItem?: boolean }) {
  const columns = useMemo(
    () =>
      job.columns([
        job.accessor((r) => `${r.item} ${r.description}`, {
          id: "item",
          header: showItem ? "Item" : "Job",
          sortFn: "alphanumeric",
          meta: { className: "whitespace-normal" },
          cell: ({ row: { original: r } }) => (
            <>
              {showItem ? (
                <Link href={`/admin/equipment/${r.itemId}`} className="block font-medium hover:underline">
                  {r.item}
                </Link>
              ) : null}
              <span className="block max-w-64 text-xs break-words text-muted-foreground">{r.description}</span>
            </>
          ),
        }),
        job.accessor("kind", { header: "Type", sortFn: "basic", meta: { className: "hidden md:table-cell capitalize" } }),
        job.accessor("started", { header: "Started", sortFn: "basic", sortDescFirst: true, meta: { className: "hidden sm:table-cell" }, cell: (c) => c.row.original.startedLabel }),
        job.accessor("finishedLabel", { header: "Finished", enableSorting: false }),
        job.display({
          id: "edit",
          header: () => <span className="sr-only">Edit</span>,
          meta: { className: "text-right" },
          cell: ({ row: { original: r } }) => (
            <RecordDialog name="maintenance" record={r.record} options={options} canDelete={canDelete} trigger={<Button size={r.open ? "sm" : "icon-sm"} variant={r.open ? "outline" : "ghost"} aria-label={`Update job for ${r.item}`} />}>
              {r.open ? "Update" : <Pencil />}
            </RecordDialog>
          ),
        }),
      ]),
    [options, canDelete, showItem],
  );
  return <DataTable columns={columns} data={rows} getRowId={(r) => r.id} pageSize={15} initialSorting={[{ id: "started", desc: true }]} empty="No maintenance recorded." />;
}

export type LoanRow = { id: string; who: string; kind: string; out: string; outLabel: string; backLabel: string; note: string };

const loan = columnsFor<LoanRow>();

const historyColumns = loan.columns([
  loan.accessor("who", {
    header: "With",
    sortFn: "alphanumeric",
    cell: ({ row: { original: r } }) => (
      <>
        <span className="block font-medium">{r.who}</span>
        <span className="block max-w-56 truncate text-xs text-muted-foreground">{r.note}</span>
      </>
    ),
  }),
  loan.accessor("kind", { header: "Type", sortFn: "basic", meta: { className: "hidden md:table-cell" } }),
  loan.accessor("out", { header: "Out", sortFn: "basic", sortDescFirst: true, cell: (c) => c.row.original.outLabel }),
  loan.accessor("backLabel", { header: "Returned", enableSorting: false }),
]);

export function LoanHistory({ rows }: { rows: LoanRow[] }) {
  return <DataTable columns={historyColumns} data={rows} getRowId={(r) => r.id} pageSize={10} initialSorting={[{ id: "out", desc: true }]} empty="Never checked out." />;
}
