import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Mail, Pencil, Phone, Plus } from "lucide-react";
import { z } from "zod";
import { PageHeader } from "@/components/admin/page-header";
import { Empty, Tag } from "@/components/studio/bits";
import { PaperworkCard } from "@/components/studio/paperwork-card";
import { RecordDialog } from "@/components/studio/record-dialog";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { requireMember } from "@/lib/admin/auth";
import { readAll } from "@/lib/studio/data";
import { dayMonth, isoDay, span } from "@/lib/studio/dates";
import { CURRENCIES } from "@/lib/studio/entities";
import { money, totals } from "@/lib/studio/money";
import { sourceLabel, stageLabel } from "@/lib/studio/pipeline";
import type { Agreement } from "@/lib/studio/legal";
import { agreementOptions } from "@/lib/studio/legal-data";
import type { Booking, Client, Crew, FinanceEntry, Project, Room } from "@/lib/studio/types";

type Params = Promise<{ id: string }>;

async function Detail({ params }: { params: Params }) {
  const { supabase, role, can } = await requireMember();
  const isAdmin = can("admin");
  const seesMoney = can("money");
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();

  const { data } = await supabase.from("clients").select("*").eq("id", id).maybeSingle();
  if (!data) notFound();
  const client = data as Client;

  const [projects, bookings, rooms, clients, crew] = await Promise.all([
    readAll<Project>(supabase, "projects", "created_at", (q) => q.eq("client_id", id)),
    readAll<Booking>(supabase, "bookings", "starts_at", (q) => q.eq("client_id", id)),
    readAll<Room>(supabase, "rooms", "name"),
    readAll<Client>(supabase, "clients", "name"),
    readAll<Crew>(supabase, "crew", "name"),
  ]);
  const ids = new Set(projects.rows.map((p) => p.id));
  const bookingIds = new Set(bookings.rows.map((b) => b.id));
  const finance = seesMoney ? await readAll<FinanceEntry>(supabase, "finance_entries", "entry_date") : { rows: [] as FinanceEntry[] };
  const entries = finance.rows.filter(
    (e) => (e.project_id && ids.has(e.project_id)) || (e.booking_id && bookingIds.has(e.booking_id)),
  );
  const roomName = new Map(rooms.rows.map((r) => [r.id, r.name]));
  const [paperwork, lists] = await Promise.all([
    readAll<Agreement>(supabase, "agreements", "title", (q) => q.eq("client_id", id)),
    agreementOptions(supabase, role),
  ]);

  return (
    <>
      <PageHeader
        crumbs={[{ label: "Clients", href: "/admin/clients" }, { label: client.name }]}
        title={client.name}
        description={[client.contact_person, `Found you via ${sourceLabel(client.source).toLowerCase()}`].filter(Boolean).join(" · ")}
        actions={
          <>
            {client.email ? (
              <a href={`mailto:${client.email}`} className={buttonVariants({ variant: "outline" })}>
                <Mail />
                Email
              </a>
            ) : null}
            {client.phone ? (
              <a href={`tel:${client.phone.replace(/[^+\d]/g, "")}`} className={buttonVariants({ variant: "outline" })}>
                <Phone />
                Call
              </a>
            ) : null}
            {seesMoney ? (
              <>
                <Link href={`/admin/billing/new?kind=quote&client=${id}`} className={buttonVariants({ variant: "outline" })}>
                  New quote
                </Link>
                <Link href={`/admin/billing/new?kind=invoice&client=${id}`} className={buttonVariants({ variant: "outline" })}>
                  New invoice
                </Link>
              </>
            ) : null}
            <RecordDialog name="client" record={client} canDelete={isAdmin} trigger={<Button />}>
              <Pencil />
              Edit
            </RecordDialog>
          </>
        }
      />
      <div className="grid items-start gap-4 p-4 md:p-6 lg:grid-cols-2">
        {client.notes ? (
          <Card className="lg:col-span-2">
            <CardContent className="break-words whitespace-pre-wrap">{client.notes}</CardContent>
          </Card>
        ) : null}

        <Card>
          <CardHeader>
            <CardTitle>Projects</CardTitle>
            <CardDescription>{projects.rows.length} in all</CardDescription>
            <CardAction>
              <RecordDialog
                name="project"
                preset={{ client_id: id }}
                options={{
                  client_id: clients.rows.map((c) => ({ value: c.id, label: c.name })),
                  manager_id: crew.rows.filter((c) => c.active).map((c) => ({ value: c.id, label: c.name })),
                }}
                trigger={<Button size="sm" variant="outline" />}
              >
                <Plus />
                New
              </RecordDialog>
            </CardAction>
          </CardHeader>
          <CardContent className="divide-y">
            {projects.rows.length === 0 ? (
              <Empty>No projects yet.</Empty>
            ) : (
              projects.rows.map((p) => (
                <Link key={p.id} href={`/admin/projects/${p.id}`} className="flex items-center justify-between gap-2 py-3 hover:underline">
                  <span className="min-w-0 truncate font-medium">{p.name}</span>
                  <Tag value={p.stage} label={stageLabel(p.stage)} />
                </Link>
              ))
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Studio bookings</CardTitle>
            <CardDescription>Bookings linked to this client record</CardDescription>
          </CardHeader>
          <CardContent className="divide-y">
            {bookings.rows.length === 0 ? (
              <Empty>None linked. Pick this client when you book a room.</Empty>
            ) : (
              [...bookings.rows].reverse().map((b) => (
                <Link key={b.id} href={`/admin/calendar?day=${b.starts_at.slice(0, 10)}`} className="flex items-center justify-between gap-2 py-3">
                  <span className="min-w-0">
                    <span className="block truncate font-medium">{roomName.get(b.room_id)}</span>
                    <span className="block text-xs text-muted-foreground">
                      {dayMonth(b.starts_at)} · {span(b.starts_at, b.ends_at)}
                    </span>
                  </span>
                  <Tag value={b.status} />
                </Link>
              ))
            )}
          </CardContent>
        </Card>

        {paperwork.failed ? null : (
          <PaperworkCard rows={paperwork.rows} today={isoDay(new Date())} options={lists.options} preset={{ client_id: id }} />
        )}

        {seesMoney ? (
          <Card className="lg:col-span-2">
            <CardHeader>
              <CardTitle>Money</CardTitle>
              <CardDescription>Across their projects and bookings. Only admins and finance see this.</CardDescription>
            </CardHeader>
            <CardContent className="grid gap-3">
              {entries.length === 0 ? <Empty>Nothing recorded yet.</Empty> : null}
              {CURRENCIES.map((currency) => {
                const mine = entries.filter((e) => e.currency === currency);
                if (!mine.length) return null;
                const t = totals(mine);
                return (
                  <dl key={currency} className="grid grid-cols-2 gap-3 rounded-lg border p-3 text-sm sm:grid-cols-4">
                    {([["Agreed", t.agreed], ["Received", t.received], ["Outstanding", t.outstanding], ["Net after costs", t.net]] as const).map(([label, value]) => (
                      <div key={label}>
                        <dt className="text-xs text-muted-foreground">{label}</dt>
                        <dd className={`font-medium tabular-nums ${value < 0 ? "text-destructive" : ""}`}>{money(value, currency)}</dd>
                      </div>
                    ))}
                  </dl>
                );
              })}
            </CardContent>
          </Card>
        ) : null}
      </div>
    </>
  );
}

export default function ClientPage({ params }: { params: Params }) {
  return (
    <Suspense fallback={<Skeleton className="m-6 h-96" />}>
      <Detail params={params} />
    </Suspense>
  );
}
