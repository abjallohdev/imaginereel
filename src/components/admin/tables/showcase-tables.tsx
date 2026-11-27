"use client";

import { Pencil } from "lucide-react";
import { columnsFor, DataTable } from "@/components/data-table/data-table";
import { Tag } from "@/components/studio/bits";
import { RecordDialog } from "@/components/studio/record-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { priceLabel, type PortfolioItem, type Service, type Testimonial } from "@/lib/showcase";
import type { Option } from "@/lib/studio/entities";
import { SERVICES } from "@/lib/studio/pipeline";

const category = (value: string) => SERVICES.find((s) => s.value === value)?.label ?? value;

function Edit({ label, ...props }: { label: string } & Omit<Parameters<typeof RecordDialog>[0], "trigger" | "children">) {
  return (
    <RecordDialog {...props} trigger={<Button variant="ghost" size="icon-sm" aria-label={`Edit ${label}`} />}>
      <Pencil />
    </RecordDialog>
  );
}

const service = columnsFor<Service>();
const serviceColumns = service.columns([
  service.accessor("name", {
    header: "Service",
    sortFn: "alphanumeric",
    cell: ({ row: { original: s } }) => (
      <>
        <span className="flex items-center gap-2">
          <span className="max-w-52 truncate font-medium">{s.name}</span>
          {s.featured ? <Badge variant="outline">Highlighted</Badge> : null}
        </span>
        <span className="block text-xs text-muted-foreground">{category(s.category)}</span>
      </>
    ),
  }),
  service.accessor((s) => priceLabel(s), { id: "price", header: "Price", enableSorting: false, meta: { className: "tabular-nums" } }),
  service.accessor((s) => s.delivery_time ?? "—", { id: "delivery", header: "Delivery", enableSorting: false, meta: { className: "hidden md:table-cell" } }),
  service.accessor((s) => (s.available ? "On the website" : "Hidden"), { id: "shown", header: "Shown", sortFn: "alphanumeric", meta: { className: "hidden sm:table-cell" } }),
  service.display({
    id: "edit",
    meta: { className: "w-10 text-right" },
    cell: ({ row: { original: s } }) => <Edit label={s.name} name="service" record={s} canDelete />,
  }),
]);

export function ServicesTable({ rows }: { rows: Service[] }) {
  return (
    <DataTable
      columns={serviceColumns}
      data={rows}
      getRowId={(s) => s.id}
      search="Search services"
      pageSize={20}
      initialSorting={[{ id: "name", desc: false }]}
      empty="No services yet. Add one, and set “Show on the website” when it is ready."
    />
  );
}

const work = columnsFor<PortfolioItem>();

export function PortfolioTable({ rows, projects, publisher }: { rows: PortfolioItem[]; projects: Option[]; publisher: boolean }) {
  const columns = work.columns([
    work.accessor("title", {
      header: "Piece",
      sortFn: "alphanumeric",
      cell: ({ row: { original: p } }) => (
        <span className="flex items-center gap-3">
          {p.image_url ? (
            // eslint-disable-next-line @next/next/no-img-element -- a storage address
            <img src={p.image_url} alt="" className="h-10 w-16 shrink-0 rounded object-cover" />
          ) : (
            <span className="h-10 w-16 shrink-0 rounded bg-muted" />
          )}
          <span className="min-w-0">
            <span className="block max-w-48 truncate font-medium">{p.title}</span>
            <span className="block max-w-48 truncate text-xs text-muted-foreground">
              {p.status === "draft" && p.review_note ? p.review_note : category(p.category)}
            </span>
          </span>
        </span>
      ),
    }),
    work.accessor("status", { header: "Status", sortFn: "alphanumeric", cell: (c) => <Tag value={c.getValue()} /> }),
    work.accessor((p) => (p.client_cleared ? "Agreed" : "Not yet"), { id: "cleared", header: "Client", meta: { className: "hidden md:table-cell" } }),
    work.display({
      id: "edit",
      meta: { className: "w-10 text-right" },
      cell: ({ row: { original: p } }) =>
        publisher ? (
          <Edit label={p.title} name="portfolio" record={p} options={{ project_id: projects }} canDelete />
        ) : p.status !== "published" ? (
          // Staff prepare and submit; publishing and ordering are an admin's decision.
          <Edit label={p.title} name="portfolio" record={p} options={staffOptions(projects)} hide={["featured"]} />
        ) : null,
    }),
  ]);
  return (
    <DataTable
      columns={columns}
      data={rows}
      getRowId={(p) => p.id}
      search="Search the portfolio"
      pageSize={20}
      empty="Nothing here yet."
    />
  );
}

export function staffOptions(projects: Option[]) {
  return {
    project_id: projects,
    status: [
      { value: "draft", label: "Draft" },
      { value: "in_review", label: "Send for approval" },
    ],
  };
}

const quote = columnsFor<Testimonial>();

export function TestimonialsTable({ rows, projects }: { rows: Testimonial[]; projects: Option[] }) {
  const columns = quote.columns([
    quote.accessor("author", {
      header: "From",
      sortFn: "alphanumeric",
      cell: ({ row: { original: t } }) => (
        <>
          <span className="block max-w-40 truncate font-medium">{t.author}</span>
          <span className="block max-w-40 truncate text-xs text-muted-foreground">{t.role}</span>
        </>
      ),
    }),
    quote.accessor("quote", {
      header: "Quote",
      enableSorting: false,
      meta: { className: "hidden sm:table-cell" },
      cell: (c) => <span className="block max-w-md truncate">{c.getValue()}</span>,
    }),
    quote.accessor("status", { header: "Status", sortFn: "alphanumeric", cell: (c) => <Tag value={c.getValue()} /> }),
    quote.display({
      id: "edit",
      meta: { className: "w-10 text-right" },
      cell: ({ row: { original: t } }) => (
        <Edit label={`quote from ${t.author}`} name="testimonial" record={t} options={{ project_id: projects }} canDelete />
      ),
    }),
  ]);
  return (
    <DataTable columns={columns} data={rows} getRowId={(t) => t.id} search="Search testimonials" pageSize={20} empty="No testimonials yet." />
  );
}
