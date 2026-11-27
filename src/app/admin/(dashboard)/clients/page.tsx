import { Suspense } from "react";
import { Plus } from "lucide-react";
import { PageHeader } from "@/components/admin/page-header";
import { ClientsTable } from "@/components/admin/tables/clients-table";
import { SetupNotice } from "@/components/studio/bits";
import { RecordDialog } from "@/components/studio/record-dialog";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { requireMember } from "@/lib/admin/auth";
import { readAll } from "@/lib/studio/data";
import { CURRENCIES } from "@/lib/studio/entities";
import { money, totals } from "@/lib/studio/money";
import { isWon, sourceLabel, SOURCES, winRate } from "@/lib/studio/pipeline";
import type { Client, FinanceEntry, Project } from "@/lib/studio/types";

async function Clients() {
  const { supabase, can } = await requireMember();
  const seesMoney = can("money");
  const seesLeads = can("leads");
  const [clients, projects, finance, enquiries] = await Promise.all([
    readAll<Client>(supabase, "clients", "name"),
    readAll<Project>(supabase, "projects", "name"),
    seesMoney ? readAll<FinanceEntry>(supabase, "finance_entries", "entry_date") : { rows: [] as FinanceEntry[], failed: false },
    // Sign-ups for an event aren't sales enquiries, so they don't count towards conversion.
    seesLeads
      ? readAll<{ id: string; client_id: string | null }>(supabase, "leads", "created_at", (q) => q.in("intent", ["contact", "callback"]))
      : { rows: [] as { id: string; client_id: string | null }[], failed: false },
  ]);
  if (clients.failed) return <SetupNotice />;

  const rows = clients.rows.map((c) => {
    const mine = projects.rows.filter((p) => p.client_id === c.id);
    const ids = new Set(mine.map((p) => p.id));
    const entries = finance.rows.filter((e) => e.project_id && ids.has(e.project_id));
    const received = CURRENCIES.flatMap((currency) => {
      const total = totals(entries.filter((e) => e.currency === currency)).received;
      return total ? [money(total, currency)] : [];
    });
    return {
      id: c.id,
      name: c.name,
      contact: [c.contact_person, c.phone, c.email].filter(Boolean).join(" · "),
      source: sourceLabel(c.source),
      projects: mine.length,
      won: mine.filter(isWon).length,
      received: seesMoney ? received.join(" · ") : null,
    };
  });

  const converted = enquiries.rows.filter((l) => l.client_id).length;
  const rate = winRate(projects.rows);
  const sources = SOURCES.map((s) => {
    const from = clients.rows.filter((c) => c.source === s.value);
    const winners = from.filter((c) => projects.rows.some((p) => p.client_id === c.id && isWon(p))).length;
    return { label: s.label, clients: from.length, winners };
  }).filter((s) => s.clients);

  return (
    <>
      <PageHeader
        crumbs={[{ label: "Clients" }]}
        title="Clients"
        description="Who you work with, and where they came from."
        actions={
          <RecordDialog name="client" trigger={<Button />}>
            <Plus />
            New client
          </RecordDialog>
        }
      />
      <div className="grid min-w-0 gap-4 p-4 md:p-6">
        <div className="grid items-start gap-4 lg:grid-cols-3">
          <Card>
            <CardHeader>
              <CardDescription>Win rate</CardDescription>
              <CardTitle className="text-3xl tabular-nums">{rate === null ? "—" : `${rate}%`}</CardTitle>
            </CardHeader>
            <CardContent className="text-xs text-muted-foreground">Projects won, out of those won or lost</CardContent>
          </Card>
          {seesLeads ? (
            <Card>
              <CardHeader>
                <CardDescription>Enquiries turned into clients</CardDescription>
                <CardTitle className="text-3xl tabular-nums">
                  {enquiries.rows.length ? `${Math.round((converted / enquiries.rows.length) * 100)}%` : "—"}
                </CardTitle>
              </CardHeader>
              <CardContent className="text-xs text-muted-foreground">
                {converted} of {enquiries.rows.length} project and call-back enquiries
              </CardContent>
            </Card>
          ) : null}
          <Card>
            <CardHeader>
              <CardDescription>Lead sources</CardDescription>
            </CardHeader>
            <CardContent className="grid gap-1 text-sm">
              {sources.length === 0 ? <span className="text-muted-foreground">No clients yet</span> : null}
              {sources.map((s) => (
                <p key={s.label} className="flex justify-between gap-2">
                  <span>{s.label}</span>
                  <span className="text-muted-foreground tabular-nums">
                    {s.clients} · {s.winners} won work
                  </span>
                </p>
              ))}
            </CardContent>
          </Card>
        </div>
        <Card className="min-w-0">
          <CardContent>
            <ClientsTable rows={rows} money={seesMoney} />
          </CardContent>
        </Card>
      </div>
    </>
  );
}

export default function ClientsPage() {
  return (
    <Suspense fallback={<Skeleton className="m-6 h-96" />}>
      <Clients />
    </Suspense>
  );
}
