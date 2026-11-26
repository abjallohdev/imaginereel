import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { ChevronLeft, ChevronRight, Download, Inbox } from "lucide-react";
import { Filters } from "@/components/admin/filters";
import { Initials, StatusBadge } from "@/components/admin/lead-bits";
import { PageHeader } from "@/components/admin/page-header";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardFooter, CardHeader } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { requireAdmin } from "@/lib/admin/auth";
import {
  formatWhen,
  INTENT_LABELS,
  leadQuery,
  parseFilters,
  STATUSES,
  type Lead,
} from "@/lib/admin/leads";

const PAGE_SIZE = 25;
type Search = Promise<Record<string, string | string[] | undefined>>;

async function Enquiries({ searchParams }: { searchParams: Search }) {
  const { supabase } = await requireAdmin();
  const params = await searchParams;
  const filters = parseFilters(params);
  const page = Math.max(1, Number.parseInt(String(params.page ?? "1"), 10) || 1);

  const list = await leadQuery(supabase, filters).range((page - 1) * PAGE_SIZE, page * PAGE_SIZE - 1);

  const query = new URLSearchParams(Object.entries(filters).filter(([, v]) => v));
  const hrefWith = (changes: Record<string, string>) => {
    const next = new URLSearchParams(query);
    Object.entries(changes).forEach(([k, v]) => (v ? next.set(k, v) : next.delete(k)));
    return `/admin/enquiries${next.size ? `?${next}` : ""}`;
  };
  // A page past the end (for example after deleting) is empty or an error.
  if (page > 1 && !list.data?.length) redirect(hrefWith({}));

  const leads = (list.data ?? []) as Lead[];
  const total = list.count ?? 0;
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const title = filters.intent ? INTENT_LABELS[filters.intent] + "s" : "Enquiries";

  return (
    <>
      <PageHeader
        crumbs={[{ label: "Website", href: "/admin/website" }, { label: title }]}
        title={title}
        description={`${total} ${total === 1 ? "record" : "records"} match`}
        actions={
          // A download, not a page: a plain anchor avoids prefetching it.
          <a href={`/admin/export?${query}`} className={buttonVariants({ variant: "outline" })}>
            <Download />
            Export CSV
          </a>
        }
      />
      <div className="p-4 md:p-6">
        <Card className="gap-4">
          <CardHeader className="flex flex-col gap-3">
            <nav aria-label="Status" className="flex flex-wrap gap-1 rounded-lg bg-muted p-1 self-start">
              {["", ...STATUSES].map((s) => (
                <Link
                  key={s || "all"}
                  href={hrefWith({ status: s })}
                  aria-current={filters.status === s ? "page" : undefined}
                  className="rounded-md px-3 py-1.5 text-sm capitalize text-muted-foreground aria-[current=page]:bg-card aria-[current=page]:font-medium aria-[current=page]:text-foreground aria-[current=page]:shadow-sm"
                >
                  {s || "all"}
                </Link>
              ))}
            </nav>
            <div className="flex w-full">
              <Filters key={query.toString()} q={filters.q} intent={filters.intent} status={filters.status} />
            </div>
          </CardHeader>

          <CardContent>
            {list.error ? (
              <p className="text-destructive">Couldn’t load enquiries. Check the database setup in ADMIN.md.</p>
            ) : leads.length === 0 ? (
              <div className="grid justify-items-center gap-2 py-14 text-muted-foreground">
                <Inbox className="size-8" />
                <p>No enquiries match.</p>
              </div>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Name</TableHead>
                    <TableHead className="hidden sm:table-cell">Type</TableHead>
                    <TableHead className="hidden lg:table-cell">Phone</TableHead>
                    <TableHead className="hidden md:table-cell">Received (GMT)</TableHead>
                    <TableHead className="text-right">Status</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {leads.map((l) => (
                    <TableRow key={l.id} className="relative">
                      <TableCell>
                        <span className="flex items-center gap-3">
                          <Initials name={l.name} className="hidden sm:flex" />
                          <span className="min-w-0">
                            {/* The ::after stretches the link over the whole row. */}
                            <Link
                              href={`/admin/enquiries/${l.id}`}
                              className="block max-w-44 truncate font-medium after:absolute after:inset-0 sm:max-w-64"
                            >
                              {l.name}
                            </Link>
                            <span className="block max-w-40 truncate text-xs text-muted-foreground sm:max-w-64">
                              {l.email || l.phone}
                            </span>
                            <span className="block text-xs text-muted-foreground sm:hidden">
                              {INTENT_LABELS[l.intent]}
                            </span>
                          </span>
                        </span>
                      </TableCell>
                      <TableCell className="hidden sm:table-cell">
                        {INTENT_LABELS[l.intent]}
                        {l.enquiry ? <span className="block text-xs text-muted-foreground">{l.enquiry}</span> : null}
                      </TableCell>
                      <TableCell className="hidden lg:table-cell">{l.phone || "—"}</TableCell>
                      <TableCell className="hidden md:table-cell">{formatWhen(l.created_at)}</TableCell>
                      <TableCell className="text-right">
                        <StatusBadge status={l.status} />
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </CardContent>

          {pages > 1 ? (
            <CardFooter className="justify-between">
              <span className="text-sm text-muted-foreground">
                Page {page} of {pages}
              </span>
              <span className="flex gap-2">
                {page > 1 ? (
                  <Link href={hrefWith({ page: String(page - 1) })} className={buttonVariants({ variant: "outline", size: "sm" })}>
                    <ChevronLeft />
                    Newer
                  </Link>
                ) : null}
                {page < pages ? (
                  <Link href={hrefWith({ page: String(page + 1) })} className={buttonVariants({ variant: "outline", size: "sm" })}>
                    Older
                    <ChevronRight />
                  </Link>
                ) : null}
              </span>
            </CardFooter>
          ) : null}
        </Card>
      </div>
    </>
  );
}

export default function EnquiriesPage({ searchParams }: { searchParams: Search }) {
  return (
    <Suspense fallback={<Skeleton className="m-6 h-96" />}>
      <Enquiries searchParams={searchParams} />
    </Suspense>
  );
}
