"use client";

import { useMemo } from "react";
import { columnsFor, DataTable } from "@/components/data-table/data-table";
import { Tag } from "@/components/studio/bits";
import { useCan } from "@/components/admin/permissions-provider";
import { RecordDialog } from "@/components/studio/record-dialog";
import { Button } from "@/components/ui/button";
import { addDays, isoDay, onDay, shortDay, span } from "@/lib/studio/dates";
import type { Option } from "@/lib/studio/entities";
import type { Allocation, Crew, Equipment } from "@/lib/studio/types";

export type ResourceRow = {
  record: Crew | Equipment;
  id: string;
  name: string;
  sub: string;
  state: string | null;
  bookable: boolean;
  items: (Allocation & { label: string })[];
  /** Days off, as [first, last] YYYY-MM-DD. */
  off: [string, string][];
};

type Props = {
  kind: "crew" | "equipment";
  rows: ResourceRow[];
  /** First day (Monday) of the week shown, as YYYY-MM-DD. */
  weekStart: string;
  today: string;
  options: Record<string, Option[]>;
  isAdmin: boolean;
  empty: string;
};

const column = columnsFor<ResourceRow>();

/** A week's rota: one row per person or item, one column per day. */
export function ScheduleTable({ kind, rows, weekStart, today, options, isAdmin, empty }: Props) {
  const can = useCan();
  const columns = useMemo(() => {
    const field = kind === "crew" ? "crew_id" : "equipment_id";
    const days = Array.from({ length: 7 }, (_, i) => addDays(new Date(`${weekStart}T00:00:00Z`), i));
    // An assigned person or item may since have been marked unavailable: still name it when editing.
    const optionsFor = (row: ResourceRow) => ({
      ...options,
      [field]: options[field].some((o) => o.value === row.id) ? options[field] : [...options[field], { value: row.id, label: row.name }],
    });

    return column.columns([
      column.accessor((r) => `${r.name} ${r.sub}`, {
        id: "name",
        header: "Name",
        sortFn: "alphanumeric",
        meta: { className: "w-40 align-top whitespace-normal" },
        cell: ({ row: { original: r } }) => (
          <>
            <span className="block text-sm font-medium break-words">{r.name}</span>
            <span className="block text-muted-foreground">{r.sub}</span>
            {r.state ? <Tag value={r.state} /> : null}
            {isAdmin || (kind === "equipment" && can("kit")) ? (
              <RecordDialog name={kind} record={r.record} canDelete={isAdmin} trigger={<Button variant="link" size="xs" className="h-auto p-0" />}>
                Edit
              </RecordDialog>
            ) : null}
          </>
        ),
      }),
      ...days.map((d) => {
        const day = isoDay(d);
        return column.display({
          id: day,
          header: () => (
            <span className={day === today ? "text-foreground" : "text-muted-foreground"}>
              {shortDay(d)}
              {day === today ? " · today" : ""}
            </span>
          ),
          meta: { className: "border-l p-1 align-top" },
          cell: ({ row: { original: r } }) => (
            <div className="grid gap-1">
              {r.items
                .filter((a) => onDay(a.starts_at, a.ends_at, d))
                .map((a) =>
                  !can("schedule") ? (
                    <span key={a.id} className="grid min-w-0 rounded-md bg-primary p-1.5 whitespace-normal text-primary-foreground">
                      <span className="font-medium">{span(a.starts_at, a.ends_at)}</span>
                      <span className="truncate opacity-80">{a.label}</span>
                    </span>
                  ) : (
                  <RecordDialog
                    key={a.id}
                    name="allocation"
                    record={a}
                    canDelete={isAdmin}
                    options={optionsFor(r)}
                    trigger={<button type="button" className="grid min-w-0 cursor-pointer rounded-md bg-primary p-1.5 text-left whitespace-normal text-primary-foreground" />}
                  >
                    <span className="font-medium">{span(a.starts_at, a.ends_at)}</span>
                    <span className="truncate opacity-80">{a.label}</span>
                  </RecordDialog>
                  ),
                )}
              {r.off.some(([from, to]) => from <= day && to >= day) ? (
                <span className="rounded-md bg-rose-100 p-1.5 text-center font-medium text-rose-900 dark:bg-rose-400/20 dark:text-rose-300">Off</span>
              ) : r.bookable ? (
                <RecordDialog
                  name="allocation"
                  preset={{ starts_at: `${day}T09:00`, ends_at: `${day}T17:00`, [field]: r.id }}
                  options={options}
                  trigger={<button type="button" aria-label={`Assign ${r.name} on ${shortDay(d)}`} className="h-6 cursor-pointer rounded-md border border-dashed text-muted-foreground opacity-50 hover:opacity-100" />}
                >
                  +
                </RecordDialog>
              ) : null}
            </div>
          ),
        });
      }),
    ]);
  }, [kind, weekStart, today, options, isAdmin, can]);

  return (
    <DataTable
      columns={columns}
      data={rows}
      getRowId={(r) => r.id}
      search={`Search ${kind === "crew" ? "crew" : "equipment"}`}
      initialSorting={[{ id: "name", desc: false }]}
      empty={empty}
      className="min-w-[760px] table-fixed text-xs"
    />
  );
}
