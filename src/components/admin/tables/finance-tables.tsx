"use client";

import Link from "next/link";
import { useMemo } from "react";
import { Pencil } from "lucide-react";
import { ReceiptCell } from "@/components/billing/receipt-cell";
import { columnsFor, DataTable } from "@/components/data-table/data-table";
import { RecordDialog } from "@/components/studio/record-dialog";
import { Button } from "@/components/ui/button";
import { dayMonth } from "@/lib/studio/dates";
import { FINANCE_KINDS, type Currency, type Option } from "@/lib/studio/entities";
import { money, type Totals } from "@/lib/studio/money";
import type { FinanceEntry } from "@/lib/studio/types";

/** Sorts by currency first, then size: leones and dollars are never ranked against each other. */
const amountKey = (currency: string, value: number) => `${currency}:${(value + 1e12).toFixed(2).padStart(18, "0")}`;

/* ---------- performance per project ---------- */

export type PerformanceRow = Totals & { projectId: string; project: string; currency: Currency };

const performance = columnsFor<PerformanceRow>();

const figure = (key: "budget" | "spent" | "received" | "outstanding" | "net", header: string) =>
  performance.accessor((r) => amountKey(r.currency, r[key]), {
    id: key,
    header,
    sortFn: "basic",
    sortDescFirst: true,
    meta: { className: "text-right tabular-nums" },
    cell: ({ row: { original: r } }) => (
      <span
        className={
          (key === "net" && r.net < 0) || (key === "spent" && r.budget > 0 && r.spent > r.budget)
            ? "text-destructive"
            : key === "net"
              ? "font-medium"
              : ""
        }
      >
        {money(r[key], r.currency)}
      </span>
    ),
  });

const performanceColumns = performance.columns([
  performance.accessor("project", {
    header: "Project",
    sortFn: "alphanumeric",
    cell: ({ row: { original: r } }) => (
      <>
        <Link href={`/admin/projects/${r.projectId}`} className="font-medium hover:underline">
          {r.project}
        </Link>
        {r.budget > 0 && r.spent > r.budget ? <span className="block text-xs text-destructive">Over budget</span> : null}
      </>
    ),
  }),
  figure("budget", "Budget"),
  figure("spent", "Spent"),
  figure("received", "Received"),
  figure("outstanding", "Outstanding"),
  figure("net", "Net"),
]);

export function PerformanceTable({ rows }: { rows: PerformanceRow[] }) {
  return (
    <DataTable
      columns={performanceColumns}
      data={rows}
      getRowId={(r) => `${r.projectId}-${r.currency}`}
      pageSize={10}
      initialSorting={[{ id: "project", desc: false }]}
      empty="Link entries to a project to compare them."
    />
  );
}

/* ---------- every entry ---------- */

export type EntryRow = FinanceEntry & { project: string };

const KIND = { agreed: "Agreed fee", income: "Received", budget: "Budget", expense: "Expense" } as const;
const entry = columnsFor<EntryRow>();

export function EntriesTable({ rows, options }: { rows: EntryRow[]; options: Record<string, Option[]> }) {
  const columns = useMemo(
    () =>
      entry.columns([
        entry.accessor("entry_date", {
          header: "Date",
          sortFn: "basic",
          sortDescFirst: true,
          enableGlobalFilter: false,
          cell: (c) => dayMonth(c.getValue()),
        }),
        entry.accessor((e) => KIND[e.kind], {
          id: "kind",
          header: "Type",
          sortFn: "basic",
          cell: ({ row: { original: e } }) => (
            <span title={FINANCE_KINDS.find((k) => k.value === e.kind)?.label}>{KIND[e.kind]}</span>
          ),
        }),
        // One value holding everything worth searching for.
        entry.accessor((e) => [e.description, e.category, e.project].filter(Boolean).join(" "), {
          id: "description",
          header: "Description",
          sortFn: "alphanumeric",
          meta: { className: "max-w-64 truncate" },
          cell: ({ row: { original: e } }) => (
            <>
              {e.description || e.category || "—"}
              {e.project ? <span className="block truncate text-xs text-muted-foreground">{e.project}</span> : null}
            </>
          ),
        }),
        entry.accessor((e) => amountKey(e.currency, Number(e.amount)), {
          id: "amount",
          header: "Amount",
          sortFn: "basic",
          sortDescFirst: true,
          enableGlobalFilter: false,
          meta: { className: "text-right tabular-nums" },
          cell: ({ row: { original: e } }) => money(Number(e.amount), e.currency),
        }),
        entry.display({
          id: "receipt",
          header: "Receipt",
          meta: { className: "hidden md:table-cell" },
          cell: ({ row: { original: e } }) => <ReceiptCell entry={e} />,
        }),
        entry.display({
          id: "edit",
          header: () => <span className="sr-only">Edit</span>,
          meta: { className: "text-right" },
          cell: ({ row: { original: e } }) => (
            <RecordDialog name="finance" record={e} options={options} canDelete trigger={<Button size="icon-sm" variant="ghost" aria-label="Edit entry" />}>
              <Pencil />
            </RecordDialog>
          ),
        }),
      ]),
    [options],
  );

  return (
    <DataTable
      columns={columns}
      data={rows}
      getRowId={(e) => e.id}
      search="Search description, type or project"
      pageSize={25}
      initialSorting={[{ id: "entry_date", desc: true }]}
      empty="Nothing recorded for this year."
    />
  );
}
