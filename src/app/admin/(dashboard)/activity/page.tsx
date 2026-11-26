import { Suspense } from "react";
import { LinkTabs } from "@/components/admin/link-tabs";
import { PageHeader } from "@/components/admin/page-header";
import { ActivityTable } from "@/components/admin/tables/activity-table";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { AREAS, describe, detail, type ActivityEntry } from "@/lib/admin/activity";
import { requireAdmin } from "@/lib/admin/auth";
import { formatWhen } from "@/lib/admin/leads";

const PAGE_SIZE = 50;
type Search = Promise<{ area?: string; page?: string }>;

async function Activity({ searchParams }: { searchParams: Search }) {
  const { supabase } = await requireAdmin();
  const params = await searchParams;
  const area = AREAS.find((a) => a.value === params.area)?.value ?? "";
  const page = Math.max(1, Number.parseInt(params.page ?? "1", 10) || 1);

  let query = supabase.from("activity_log").select("*", { count: "exact" }).order("id", { ascending: false });
  if (area) query = query.eq("area", area);
  const { data, count, error } = await query.range((page - 1) * PAGE_SIZE, page * PAGE_SIZE - 1);

  const rows = ((data ?? []) as ActivityEntry[]).map((e) => ({
    id: String(e.id),
    when: formatWhen(e.at),
    who: e.actor_email ?? "Website or database",
    what: describe(e),
    item: e.label ?? "",
    detail: detail(e.changes),
  }));

  return (
    <>
      <PageHeader
        crumbs={[{ label: "Activity log" }]}
        title="Activity log"
        description="Who added, changed or deleted what. Entries can’t be edited."
      />
      <div className="grid min-w-0 gap-4 p-4 md:p-6">
        <LinkTabs
          label="Area"
          value={area || "all"}
          items={AREAS.map((a) => ({
            value: a.value || "all",
            label: a.label,
            href: a.value ? `/admin/activity?area=${a.value}` : "/admin/activity",
          }))}
        />
        <Card className="min-w-0">
          <CardContent>
            {error ? (
              <p>
                The log isn’t set up yet. Run <code>supabase/005-crm.sql</code> in the Supabase SQL editor.
              </p>
            ) : (
              <ActivityTable
                rows={rows}
                server={{
                  path: "/admin/activity",
                  query: area ? `area=${area}` : "",
                  page,
                  pages: Math.max(1, Math.ceil((count ?? 0) / PAGE_SIZE)),
                  sort: { id: "when", desc: true },
                }}
              />
            )}
          </CardContent>
        </Card>
      </div>
    </>
  );
}

export default function ActivityPage({ searchParams }: { searchParams: Search }) {
  return (
    <Suspense fallback={<Skeleton className="m-6 h-96" />}>
      <Activity searchParams={searchParams} />
    </Suspense>
  );
}
