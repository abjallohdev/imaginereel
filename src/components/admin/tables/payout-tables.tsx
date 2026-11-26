"use client";

import { useMemo } from "react";
import { PayoutDialog, PayoutRowActions, RateDialog } from "@/components/billing/payout-controls";
import { columnsFor, DataTable } from "@/components/data-table/data-table";
import type { PayoutValues, RateValues } from "@/lib/billing/schemas";
import type { Option } from "@/lib/studio/entities";

export type PayoutRow = { id: string; who: string; description: string; date: string; dateLabel: string; amount: string; status: "pending" | "paid"; paid: string };
export type DueRow = { id: string; who: string; when: string; date: string; worked: string; amount: string | null; initial: PayoutValues };
export type RateRow = { crewId: string; name: string; job: string; rate: string; has: boolean; initial: RateValues };

const payout = columnsFor<PayoutRow>();

export function PayoutsTable({ rows, today, empty }: { rows: PayoutRow[]; today: string; empty: string }) {
  const columns = useMemo(
    () =>
      payout.columns([
        payout.accessor((r) => `${r.who} ${r.description}`, {
          id: "who",
          header: "Person",
          sortFn: "alphanumeric",
          cell: ({ row: { original: r } }) => (
            <>
              <span className="block font-medium">{r.who}</span>
              <span className="block max-w-56 truncate text-xs text-muted-foreground">{r.description}</span>
            </>
          ),
        }),
        payout.accessor("date", { header: "Worked", sortFn: "basic", sortDescFirst: true, meta: { className: "hidden md:table-cell" }, cell: (c) => c.row.original.dateLabel }),
        payout.accessor("amount", { header: "Amount", enableSorting: false, meta: { className: "text-right tabular-nums" } }),
        payout.accessor("paid", { header: "Paid", enableSorting: false, meta: { className: "hidden lg:table-cell" } }),
        payout.display({ id: "act", header: () => <span className="sr-only">Actions</span>, meta: { className: "text-right" }, cell: ({ row: { original: r } }) => <PayoutRowActions id={r.id} status={r.status} today={today} /> }),
      ]),
    [today],
  );
  return <DataTable columns={columns} data={rows} getRowId={(r) => r.id} search="Search people or work" pageSize={20} initialSorting={[{ id: "date", desc: true }]} empty={empty} />;
}

const due = columnsFor<DueRow>();

export function DueTable({ rows, crew, projects }: { rows: DueRow[]; crew: Option[]; projects: Option[] }) {
  const columns = useMemo(
    () =>
      due.columns([
        due.accessor("who", { header: "Person", sortFn: "alphanumeric", cell: (c) => <span className="font-medium">{c.getValue()}</span> }),
        due.accessor("date", { header: "Worked", sortFn: "basic", sortDescFirst: true, cell: (c) => c.row.original.when }),
        due.accessor("worked", { header: "Time", enableSorting: false, meta: { className: "hidden md:table-cell" } }),
        due.accessor((r) => r.amount ?? "", { id: "amount", header: "At their rate", enableSorting: false, meta: { className: "text-right tabular-nums" }, cell: (c) => c.getValue() || <span className="text-muted-foreground">No rate set</span> }),
        due.display({
          id: "add",
          header: () => <span className="sr-only">Add</span>,
          meta: { className: "text-right" },
          cell: ({ row: { original: r } }) => <PayoutDialog label="Add payout" allocationId={r.id} initial={r.initial} crew={crew} projects={projects} />,
        }),
      ]),
    [crew, projects],
  );
  return <DataTable columns={columns} data={rows} getRowId={(r) => r.id} pageSize={20} initialSorting={[{ id: "date", desc: true }]} empty="Every finished assignment has a payout." />;
}

const rate = columnsFor<RateRow>();

const rateColumns = rate.columns([
  rate.accessor("name", {
    header: "Person",
    sortFn: "alphanumeric",
    cell: ({ row: { original: r } }) => (
      <>
        <span className="block font-medium">{r.name}</span>
        <span className="block text-xs text-muted-foreground">{r.job}</span>
      </>
    ),
  }),
  rate.accessor("rate", { header: "Rate", enableSorting: false }),
  rate.display({ id: "set", header: () => <span className="sr-only">Set</span>, meta: { className: "text-right" }, cell: ({ row: { original: r } }) => <RateDialog crewId={r.crewId} name={r.name} initial={r.initial} has={r.has} /> }),
]);

export function RatesTable({ rows }: { rows: RateRow[] }) {
  return <DataTable columns={rateColumns} data={rows} getRowId={(r) => r.crewId} search="Search crew" initialSorting={[{ id: "name", desc: false }]} empty="Add crew first, under Crew & equipment." />;
}
