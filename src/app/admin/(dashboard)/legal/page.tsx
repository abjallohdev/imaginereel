import { Suspense } from "react";
import { Plus } from "lucide-react";
import { LinkTabs } from "@/components/admin/link-tabs";
import { PageHeader } from "@/components/admin/page-header";
import { LegalTable } from "@/components/admin/tables/legal-table";
import { RecordDialog } from "@/components/studio/record-dialog";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { requireMember } from "@/lib/admin/auth";
import { readAll } from "@/lib/studio/data";
import { dayMonth, isoDay } from "@/lib/studio/dates";
import { agreementStanding, typeLabel, WARN_DAYS, type Agreement } from "@/lib/studio/legal";
import { agreementOptions } from "@/lib/studio/legal-data";

const TABS = ["all", "missing", "expiring"] as const;
type Search = Promise<{ tab?: string }>;

async function Legal({ searchParams }: { searchParams: Search }) {
  const { supabase, role, can } = await requireMember();
  const isAdmin = can("admin");
  const asked = (await searchParams).tab;
  const view = TABS.find((t) => t === asked) ?? "all";

  const [records, lists] = await Promise.all([
    readAll<Agreement>(supabase, "agreements", "title"),
    agreementOptions(supabase, role),
  ]);
  if (records.failed) {
    return (
      <p className="m-4 rounded-lg border bg-card p-6 md:m-6">
        Contracts aren’t set up yet. Run <code>supabase/008-legal.sql</code> in the Supabase SQL editor, then reload.
      </p>
    );
  }

  const today = isoDay(new Date());
  const projectName = new Map(lists.projects.map((p) => [p.id, p.name]));
  const clientName = new Map(lists.clients.map((c) => [c.id, c.name]));
  const crewName = new Map(lists.crew.map((c) => [c.id, c.name]));
  const rows = records.rows.map((a) => ({
    id: a.id,
    record: a,
    title: a.title,
    type: typeLabel(a.type),
    withWhom: a.party || (a.client_id ? clientName.get(a.client_id) : undefined) || (a.crew_id ? crewName.get(a.crew_id) : undefined) || "",
    project: (a.project_id && projectName.get(a.project_id)) || "",
    standing: agreementStanding(a, today),
    expires: a.expires_on ?? "9999",
    expiresLabel: a.expires_on ? dayMonth(a.expires_on) : "—",
    hasFile: Boolean(a.file_path),
  }));
  const unsigned = rows.filter((r) => ["missing", "draft", "sent"].includes(r.standing));
  const running = rows.filter((r) => r.standing === "expiring" || r.standing === "expired");
  const shown = view === "missing" ? unsigned : view === "expiring" ? running : rows;

  return (
    <>
      <PageHeader
        crumbs={[{ label: "Contracts & releases" }]}
        title="Contracts & releases"
        description={isAdmin ? "Contracts, releases, permits, licences and insurance." : "Releases, permits and music licences."}
        actions={
          <RecordDialog name="agreement" options={lists.options} trigger={<Button />}>
            <Plus />
            New document
          </RecordDialog>
        }
      />
      <div className="grid min-w-0 gap-4 p-4 md:p-6">
        <div className="grid grid-cols-3 gap-4">
          {(
            [
              ["Not signed", unsigned.length],
              [`Expiring in ${WARN_DAYS} days`, rows.filter((r) => r.standing === "expiring").length],
              ["Expired", rows.filter((r) => r.standing === "expired").length],
            ] as const
          ).map(([label, value]) => (
            <Card key={label}>
              <CardHeader>
                <CardDescription>{label}</CardDescription>
                <CardTitle className={`text-3xl tabular-nums ${label === "Expired" && value ? "text-destructive" : ""}`}>{value}</CardTitle>
              </CardHeader>
            </Card>
          ))}
        </div>
        <LinkTabs
          label="Documents"
          value={view}
          items={[
            { value: "all", label: "All", href: "/admin/legal" },
            { value: "missing", label: "Not signed", href: "/admin/legal?tab=missing" },
            { value: "expiring", label: "Expiring & expired", href: "/admin/legal?tab=expiring" },
          ]}
        />
        <Card className="min-w-0">
          <CardContent>
            <LegalTable key={view} rows={shown} options={lists.options} canDelete={isAdmin} empty={view === "all" ? "Nothing recorded yet." : "Nothing needs attention here."} />
          </CardContent>
        </Card>
      </div>
    </>
  );
}

export default function LegalPage({ searchParams }: { searchParams: Search }) {
  return (
    <Suspense fallback={<Skeleton className="m-6 h-96" />}>
      <Legal searchParams={searchParams} />
    </Suspense>
  );
}
