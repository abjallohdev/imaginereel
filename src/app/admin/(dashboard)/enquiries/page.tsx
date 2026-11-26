import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { Download } from "lucide-react";
import { Filters } from "@/components/admin/filters";
import { EnquiriesTable } from "@/components/admin/tables/enquiries-table";
import { PageHeader } from "@/components/admin/page-header";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { requireAdmin } from "@/lib/admin/auth";
import { INTENT_LABELS, leadQuery, parseFilters, parseSort, STATUSES, type Lead } from "@/lib/admin/leads";

const PAGE_SIZE = 25;
type Search = Promise<Record<string, string | string[] | undefined>>;

async function Enquiries({ searchParams }: { searchParams: Search }) {
  const { supabase } = await requireAdmin();
  const params = await searchParams;
  const filters = parseFilters(params);
  const sort = parseSort(params);
  const page = Math.max(1, Number.parseInt(String(params.page ?? "1"), 10) || 1);

  const list = await leadQuery(supabase, filters, sort).range((page - 1) * PAGE_SIZE, page * PAGE_SIZE - 1);

  const query = new URLSearchParams(Object.entries(filters).filter(([, v]) => v));
  if (params.sort) {
    query.set("sort", sort.id);
    query.set("dir", sort.desc ? "desc" : "asc");
  }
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
              <Filters key={query.toString()} q={filters.q} intent={filters.intent} status={filters.status} sort={params.sort ? sort : null} />
            </div>
          </CardHeader>

          <CardContent>
            {list.error ? (
              <p className="text-destructive">Couldn’t load enquiries. Check the database setup in ADMIN.md.</p>
            ) : (
              <EnquiriesTable rows={leads} server={{ path: "/admin/enquiries", query: query.toString(), page, pages, sort }} />
            )}
          </CardContent>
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
