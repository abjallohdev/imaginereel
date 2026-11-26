"use client";

import { useMemo } from "react";
import { Pencil } from "lucide-react";
import { columnsFor, DataTable } from "@/components/data-table/data-table";
import { AgreementFile } from "@/components/studio/agreement-file";
import { Tag } from "@/components/studio/bits";
import { RecordDialog } from "@/components/studio/record-dialog";
import { Button } from "@/components/ui/button";
import type { Option } from "@/lib/studio/entities";

export type AgreementRow = {
  id: string;
  record: { id: string };
  title: string;
  type: string;
  withWhom: string;
  project: string;
  standing: string;
  expires: string;
  expiresLabel: string;
  hasFile: boolean;
};

const column = columnsFor<AgreementRow>();

export function LegalTable({ rows, options, canDelete, empty }: { rows: AgreementRow[]; options: Record<string, Option[]>; canDelete: boolean; empty: string }) {
  const columns = useMemo(
    () =>
      column.columns([
        column.accessor((r) => `${r.title} ${r.type} ${r.withWhom} ${r.project}`, {
          id: "title",
          header: "Document",
          sortFn: "alphanumeric",
          meta: { className: "whitespace-normal" },
          cell: ({ row: { original: r } }) => (
            <>
              <span className="block max-w-64 font-medium break-words">{r.title}</span>
              <span className="block max-w-64 text-xs text-muted-foreground">{[r.type, r.withWhom].filter(Boolean).join(" · ")}</span>
              {/* On phones the signed copy sits under the title: releases are often signed on location. */}
              <span className="mt-1 block md:hidden">
                <AgreementFile id={r.id} title={r.title} hasFile={r.hasFile} />
              </span>
            </>
          ),
        }),
        column.accessor("project", { header: "Project", sortFn: "alphanumeric", meta: { className: "hidden xl:table-cell" }, cell: (c) => c.getValue() || "—" }),
        column.accessor("standing", { header: "Status", sortFn: "basic", cell: (c) => <Tag value={c.getValue()} /> }),
        column.accessor("expires", { header: "Expires", sortFn: "basic", meta: { className: "hidden md:table-cell" }, cell: (c) => c.row.original.expiresLabel }),
        column.display({ id: "file", header: "Signed copy", meta: { className: "hidden md:table-cell" }, cell: ({ row: { original: r } }) => <AgreementFile id={r.id} title={r.title} hasFile={r.hasFile} /> }),
        column.display({
          id: "edit",
          header: () => <span className="sr-only">Edit</span>,
          meta: { className: "text-right" },
          cell: ({ row: { original: r } }) => (
            <RecordDialog name="agreement" record={r.record} options={options} canDelete={canDelete} trigger={<Button size="icon-sm" variant="ghost" aria-label={`Edit ${r.title}`} />}>
              <Pencil />
            </RecordDialog>
          ),
        }),
      ]),
    [options, canDelete],
  );
  return <DataTable columns={columns} data={rows} getRowId={(r) => r.id} search="Search title, person or project" pageSize={20} initialSorting={[{ id: "expires", desc: false }]} empty={empty} />;
}
