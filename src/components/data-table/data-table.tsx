"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import {
  columnFilteringFeature,
  createColumnHelper,
  createFilteredRowModel,
  createPaginatedRowModel,
  createSortedRowModel,
  filterFn_includesString,
  globalFilteringFeature,
  rowPaginationFeature,
  rowSortingFeature,
  sortFn_alphanumeric,
  sortFn_basic,
  tableFeatures,
  useTable,
  type ColumnDef,
  type SortingState,
} from "@tanstack/react-table";
import { ArrowDown, ArrowUp, ChevronLeft, ChevronRight, ChevronsUpDown, Search } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

const features = tableFeatures({
  rowSortingFeature,
  columnFilteringFeature,
  globalFilteringFeature,
  rowPaginationFeature,
  sortedRowModel: createSortedRowModel(),
  filteredRowModel: createFilteredRowModel(),
  paginatedRowModel: createPaginatedRowModel(),
  sortFns: { alphanumeric: sortFn_alphanumeric, basic: sortFn_basic },
  filterFns: { includesString: filterFn_includesString },
  columnMeta: {} as { className?: string },
});

export const columnsFor = <T extends object>() => createColumnHelper<typeof features, T>();

// Each column has its own value type; the table itself doesn't care which.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type Columns<T extends object> = ColumnDef<typeof features, T, any>[];

/** For tables whose rows live on the server: sorting and paging are carried in the address. */
export type ServerPaging = {
  path: string;
  query: string;
  page: number;
  pages: number;
  sort: { id: string; desc: boolean };
};

type Props<T extends object> = {
  columns: Columns<T>;
  data: T[];
  getRowId: (row: T) => string;
  empty: React.ReactNode;
  /** Placeholder for a search box over the loaded rows. */
  search?: string;
  /** Rows per page; omit to show everything. */
  pageSize?: number;
  initialSorting?: SortingState;
  server?: ServerPaging;
  className?: string;
};

const ARIA = { asc: "ascending", desc: "descending" } as const;

export function DataTable<T extends object>({
  columns,
  data,
  getRowId,
  empty,
  search,
  pageSize,
  initialSorting = [],
  server,
  className,
}: Props<T>) {
  const router = useRouter();
  const [sorting, setSorting] = useState<SortingState>(initialSorting);
  const [filter, setFilter] = useState("");
  const [pagination, setPagination] = useState({ pageIndex: 0, pageSize: pageSize ?? Number.MAX_SAFE_INTEGER });

  const serverHref = (changes: Record<string, string>) => {
    const next = new URLSearchParams(server!.query);
    Object.entries(changes).forEach(([k, v]) => (v ? next.set(k, v) : next.delete(k)));
    return `${server!.path}${next.size ? `?${next}` : ""}`;
  };

  const table = useTable({
    features,
    columns,
    data,
    getRowId,
    state: { sorting: server ? [server.sort] : sorting, globalFilter: filter, pagination },
    onSortingChange: (updater) => {
      const current = server ? [server.sort] : sorting;
      const next = typeof updater === "function" ? updater(current) : updater;
      if (!server) return setSorting(next);
      const [first] = next;
      if (first) router.push(serverHref({ sort: first.id, dir: first.desc ? "desc" : "asc", page: "" }), { scroll: false });
    },
    onGlobalFilterChange: setFilter,
    onPaginationChange: setPagination,
    globalFilterFn: "includesString",
    manualSorting: Boolean(server),
    manualPagination: Boolean(server),
    enableSortingRemoval: false,
    // Editing a row must not throw the reader back to page one.
    autoResetPageIndex: false,
  });

  const filtered = table.getFilteredRowModel().rows.length;
  const pages = server ? server.pages : pageSize ? Math.max(1, Math.ceil(filtered / pageSize)) : 1;
  const page = server ? server.page : pagination.pageIndex + 1;

  // Deleting the last row of the last page would otherwise leave an empty one. Adjusting
  // state during render (not in an effect) corrects it before anything is painted.
  if (!server && pagination.pageIndex >= pages) setPagination((p) => ({ ...p, pageIndex: pages - 1 }));

  const turn = (to: number, label: string, icon: React.ReactNode, disabled: boolean) =>
    server && !disabled ? (
      <Link href={serverHref({ page: to > 1 ? String(to) : "" })} className={buttonVariants({ variant: "outline", size: "sm" })}>
        {icon}
        {label}
      </Link>
    ) : (
      <Button
        type="button"
        variant="outline"
        size="sm"
        disabled={disabled}
        onClick={() => setPagination((p) => ({ ...p, pageIndex: to - 1 }))}
      >
        {icon}
        {label}
      </Button>
    );

  const rows = table.getRowModel().rows;

  return (
    <div className="grid min-w-0 gap-3">
      {search && data.length > 0 ? (
        <div className="relative max-w-xs">
          <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={filter}
            onChange={(e) => {
              setFilter(e.target.value);
              setPagination((p) => ({ ...p, pageIndex: 0 }));
            }}
            placeholder={search}
            aria-label={search}
            className="pl-8"
          />
        </div>
      ) : null}

      {rows.length === 0 ? (
        <div className="py-12 text-center text-sm text-muted-foreground">{filter ? "Nothing matches your search." : empty}</div>
      ) : (
        <Table className={className}>
          <TableHeader>
            {table.getHeaderGroups().map((group) => (
              <TableRow key={group.id}>
                {group.headers.map((header) => {
                  const sorted = header.column.getIsSorted();
                  const label = header.isPlaceholder ? null : <table.FlexRender header={header} />;
                  return (
                    <TableHead
                      key={header.id}
                      aria-sort={sorted ? ARIA[sorted] : undefined}
                      className={header.column.columnDef.meta?.className}
                    >
                      {header.column.getCanSort() ? (
                        <button
                          type="button"
                          onClick={header.column.getToggleSortingHandler()}
                          className="inline-flex cursor-pointer items-center gap-1 font-medium hover:text-foreground"
                        >
                          {label}
                          {sorted === "asc" ? (
                            <ArrowUp className="size-3.5" />
                          ) : sorted === "desc" ? (
                            <ArrowDown className="size-3.5" />
                          ) : (
                            <ChevronsUpDown className="size-3.5 opacity-40" />
                          )}
                        </button>
                      ) : (
                        label
                      )}
                    </TableHead>
                  );
                })}
              </TableRow>
            ))}
          </TableHeader>
          <TableBody>
            {rows.map((row) => (
              // "relative" lets a cell's link stretch over the whole row.
              <TableRow key={row.id} className="relative">
                {row.getAllCells().map((cell) => (
                  <TableCell key={cell.id} className={cell.column.columnDef.meta?.className}>
                    <table.FlexRender cell={cell} />
                  </TableCell>
                ))}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}

      {pages > 1 ? (
        <nav aria-label="Pages" className="flex items-center justify-between gap-2">
          <span className="text-sm text-muted-foreground">
            Page {page} of {pages}
          </span>
          <span className="flex gap-2">
            {turn(page - 1, "Previous", <ChevronLeft />, page <= 1)}
            {turn(page + 1, "Next", <ChevronRight />, page >= pages)}
          </span>
        </nav>
      ) : null}
    </div>
  );
}
