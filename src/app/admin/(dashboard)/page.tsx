import Link from "next/link";
import { Suspense, type ReactNode } from "react";
import { CalendarDays, Plus } from "lucide-react";
import { RecordDialog } from "@/components/studio/record-dialog";
import { PageHeader } from "@/components/admin/page-header";
import { Empty, SetupNotice, Tag } from "@/components/studio/bits";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { requireMember } from "@/lib/admin/auth";
import { standing, type Doc } from "@/lib/billing/types";
import { readAll } from "@/lib/studio/data";
import { addDays, dayName, isoDay, onDay, parseDay, span } from "@/lib/studio/dates";
import { reminders } from "@/lib/studio/gear";
import { legalReminders, type Agreement } from "@/lib/studio/legal";
import { money, unpaid } from "@/lib/studio/money";
import type { Allocation, Booking, Client, Crew, Deliverable, Equipment, FinanceEntry, Loan, Project, Room, Task } from "@/lib/studio/types";

/** One line in a list: what, a detail, and something on the right. */
function Row({ href, title, detail, late, aside }: { href: string; title: string; detail: ReactNode; late?: boolean; aside?: ReactNode }) {
  return (
    <li>
      <Link href={href} className="-mx-2 flex items-center gap-3 rounded-lg px-2 py-2.5 hover:bg-muted">
        <span className="min-w-0 flex-1">
          <span className="block truncate font-medium">{title}</span>
          <span className={`block truncate text-xs ${late ? "text-destructive" : "text-muted-foreground"}`}>{detail}</span>
        </span>
        {aside}
      </Link>
    </li>
  );
}

function Panel({ title, note, empty, children }: { title: string; note?: string; empty: string; children: ReactNode[] }) {
  return (
    <Card className="min-w-0">
      <CardHeader>
        <CardTitle>{title}</CardTitle>
        {note ? <CardDescription>{note}</CardDescription> : null}
      </CardHeader>
      <CardContent>
        {children.length ? <ul className="divide-y">{children}</ul> : <Empty>{empty}</Empty>}
      </CardContent>
    </Card>
  );
}

async function Today() {
  const { supabase, can } = await requireMember();
  const seesMoney = can("money");
  const seesLeads = can("leads");
  const publishes = can("website");
  const today = isoDay(new Date());
  const start = parseDay(today)!;
  const weekEnd = addDays(start, 8);
  const soon = isoDay(addDays(start, 7));
  const upcoming = <T,>(table: string) =>
    readAll<T>(supabase, table, "starts_at", (q) => q.lt("starts_at", weekEnd.toISOString()).gt("ends_at", start.toISOString()));

  const [bookings, allocations, rooms, crew, kit, projects, deliverables, tasks, finance, fresh, invoices, loans, paperwork, awaiting, clients] = await Promise.all([
    upcoming<Booking>("bookings"),
    upcoming<Allocation>("allocations"),
    readAll<Room>(supabase, "rooms", "name"),
    readAll<Crew>(supabase, "crew", "name"),
    readAll<Equipment>(supabase, "equipment", "name"),
    readAll<Project>(supabase, "projects", "name"),
    readAll<Deliverable>(supabase, "deliverables", "due_date", (q) => q.lte("due_date", soon)),
    readAll<Task>(supabase, "tasks", "due_date", (q) => q.lte("due_date", soon)),
    // Money and enquiries are only asked for on behalf of admins.
    seesMoney ? readAll<FinanceEntry>(supabase, "finance_entries", "entry_date") : { rows: [] as FinanceEntry[], failed: false },
    seesLeads ? supabase.from("leads").select("id", { count: "exact", head: true }).eq("status", "new") : { count: 0 },
    seesMoney
      ? readAll<Doc>(supabase, "documents", "due_date", (q) => q.eq("kind", "invoice").eq("status", "sent").lt("due_date", today))
      : { rows: [] as Doc[], failed: false },
    readAll<Loan>(supabase, "equipment_loans", "out_at", (q) => q.is("returned_at", null)),
    // Row-level security gives staff only releases, permits and licences.
    readAll<Agreement>(supabase, "agreements", "title"),
    publishes
      ? supabase.from("portfolio_items").select("id", { count: "exact", head: true }).eq("status", "in_review")
      : { count: 0 },
    // Only for the "New project" form.
    can("projects") ? readAll<Client>(supabase, "clients", "name") : { rows: [] as Client[], failed: false },
  ]);
  if (bookings.failed || rooms.failed) return <SetupNotice />;

  const names = new Map<string, string>([...rooms.rows, ...crew.rows, ...kit.rows, ...projects.rows].map((r) => [r.id, r.name]));
  const projectById = new Map(projects.rows.map((p) => [p.id, p]));
  const live = bookings.rows.filter((b) => b.status !== "cancelled");
  const todays = live.filter((b) => onDay(b.starts_at, b.ends_at, start));
  const later = live.filter((b) => !todays.includes(b));
  const onToday = allocations.rows.filter((a) => onDay(a.starts_at, a.ends_at, start));
  const active = (projectId: string) => projectById.get(projectId)?.stage !== "lost";
  const due = deliverables.rows.filter((d) => d.status !== "delivered" && d.status !== "approved" && active(d.project_id));
  const todo = tasks.rows.filter((t) => t.status !== "done" && active(t.project_id));
  const owed = unpaid(finance.rows);
  const overdue = invoices.rows.map((doc) => ({ doc, ...standing(doc, finance.rows, today) })).filter((i) => i.balance > 0);
  const free = rooms.rows.filter((r) => r.active && !todays.some((b) => b.room_id === r.id)).length;

  // A job is a project, or a booking with no project (which may be older than this week).
  const unnamed = owed.map((o) => o.jobId).filter((id) => !names.has(id));
  const older = unnamed.length
    ? await supabase.from("bookings").select("id,client_name,starts_at").in("id", unnamed.slice(0, 100))
    : { data: [] as { id: string; client_name: string; starts_at: string }[] };
  const jobs = new Map((older.data ?? []).map((b) => [b.id, b]));

  const dueLabel = (date: string) => (date < today ? "Overdue" : date === today ? "Due today" : "Due");
  const bookingRow = (b: Booking, withDay: boolean) => (
    <Row
      key={b.id}
      href={`/admin/calendar?day=${b.starts_at.slice(0, 10) < today ? today : b.starts_at.slice(0, 10)}`}
      title={b.client_name}
      detail={[names.get(b.room_id), withDay ? dayName(b.starts_at) : null, span(b.starts_at, b.ends_at)].filter(Boolean).join(" · ")}
      aside={<Tag value={b.status} />}
    />
  );

  const stats = [
    { label: "Bookings today", value: todays.length, href: "/admin/calendar" },
    { label: "Overdue deliverables", value: due.filter((d) => d.due_date! < today).length, href: "/admin/projects", warn: true },
    { label: "Overdue tasks", value: todo.filter((t) => t.due_date! < today).length, href: "/admin/tasks?tab=overdue", warn: true },
    { label: "Tasks due this week", value: todo.filter((t) => t.due_date! >= today).length, href: "/admin/tasks" },
    ...(seesLeads ? [{ label: "New enquiries", value: fresh.count ?? 0, href: "/admin/enquiries?status=new" }] : []),
  ];

  return (
    <>
      <PageHeader
        crumbs={[{ label: "Today" }]}
        title="Today"
        description={dayName(start)}
        actions={
          <>
            {/* Each one is only offered to a role that can use it. */}
            <RecordDialog
              name="project"
              options={{
                client_id: clients.rows.map((c) => ({ value: c.id, label: c.name })),
                manager_id: crew.rows.filter((c) => c.active).map((c) => ({ value: c.id, label: c.name })),
              }}
              trigger={<Button />}
            >
              <Plus />
              New project
            </RecordDialog>
            <RecordDialog name="client" trigger={<Button variant="outline" />}>
              <Plus />
              New client
            </RecordDialog>
            {seesMoney ? (
              <Link href="/admin/billing/new?kind=quote" className={buttonVariants({ variant: "outline" })}>
                <Plus />
                New quote
              </Link>
            ) : null}
            {can("bookings") ? (
              <Link href={`/admin/calendar?day=${today}`} className={buttonVariants({ variant: "outline" })}>
                <Plus />
                Book a room
              </Link>
            ) : null}
          </>
        }
      />
      <div className="grid min-w-0 gap-6 p-4 md:p-6">
        <div className={`grid grid-cols-2 gap-4 ${seesLeads ? "lg:grid-cols-3 xl:grid-cols-5" : "xl:grid-cols-4"}`}>
          {stats.map((s) => (
            <Link key={s.label} href={s.href}>
              <Card className="h-full hover:ring-2 hover:ring-(--gold)">
                <CardHeader>
                  <CardDescription>{s.label}</CardDescription>
                  <CardTitle className={`text-3xl tabular-nums ${s.warn && s.value ? "text-destructive" : ""}`}>{s.value}</CardTitle>
                </CardHeader>
              </Card>
            </Link>
          ))}
        </div>

        {awaiting.count ? (
          <Link href="/admin/portfolio?status=in_review" className="rounded-lg border bg-card px-4 py-3 text-sm hover:bg-muted">
            {awaiting.count === 1 ? "1 portfolio piece is" : `${awaiting.count} portfolio pieces are`} waiting for your approval →
          </Link>
        ) : null}

        <section className="grid gap-3">
          <h2 className="text-sm font-medium text-muted-foreground">In the studio</h2>
          <div className="grid items-start gap-4 lg:grid-cols-2 xl:grid-cols-3">
            <Panel title="In the studio today" note={free === 0 ? "Every room has a booking" : `${free} ${free === 1 ? "room" : "rooms"} with nothing booked`} empty="No bookings today.">
            {todays.map((b) => bookingRow(b, false))}
          </Panel>
            <Panel title="Next 7 days" empty="Nothing booked yet.">
            {later.map((b) => bookingRow(b, true))}
          </Panel>
            <Panel title="Crew and kit out today" empty="No one is assigned today.">
            {onToday.map((a) => (
              <Row
                key={a.id}
                href="/admin/schedule"
                title={names.get((a.crew_id ?? a.equipment_id)!) ?? "—"}
                detail={[span(a.starts_at, a.ends_at), a.note || (a.project_id ? names.get(a.project_id) : null)].filter(Boolean).join(" · ")}
                aside={<CalendarDays className="size-4 text-muted-foreground" />}
              />
            ))}
          </Panel>
          </div>
        </section>
        <section className="grid gap-3">
          <h2 className="text-sm font-medium text-muted-foreground">Work due</h2>
          <div className="grid items-start gap-4 lg:grid-cols-2">
            <Panel title="Client deliverables" note="Overdue or due within a week" empty="Nothing due.">
            {due.map((d) => (
              <Row
                key={d.id}
                href={`/admin/projects/${d.project_id}`}
                title={d.title}
                late={d.due_date! < today}
                detail={`${dueLabel(d.due_date!)} ${dayName(d.due_date!)} · ${names.get(d.project_id) ?? ""}`}
                aside={<Tag value={d.status} />}
              />
            ))}
          </Panel>
            <Panel title="Tasks" note="Overdue or due within a week" empty="Nothing due.">
            {todo.map((t) => (
              <Row
                key={t.id}
                href={`/admin/projects/${t.project_id}?tab=workflow`}
                title={t.title}
                late={t.due_date! < today}
                detail={[`${dueLabel(t.due_date!)} ${dayName(t.due_date!)}`, t.crew_id ? names.get(t.crew_id) : t.assignee, names.get(t.project_id)].filter(Boolean).join(" · ")}
                aside={<Tag value={t.status} />}
              />
            ))}
          </Panel>
          </div>
        </section>
        <section className="grid gap-3">
          <h2 className="text-sm font-medium text-muted-foreground">Needs attention</h2>
          <div className="grid items-start gap-4 lg:grid-cols-2">
            <Panel title="Equipment reminders" note="Late returns, servicing, insurance and hire dates" empty="Nothing to chase.">
            {reminders(kit.rows, loans.rows, new Date()).map((r) => (
              <Row key={`${r.itemId}-${r.detail}`} href={`/admin/equipment/${r.itemId}`} title={r.title} late={r.late} detail={r.detail} />
            ))}
          </Panel>
            <Panel title="Contracts & releases" note="Expiring, expired, or unsigned on work underway" empty="Nothing to chase.">
            {legalReminders(paperwork.rows, projects.rows, today).map((r) => (
              <Row key={r.id} href="/admin/legal" title={r.title} late={r.late} detail={r.detail} />
            ))}
          </Panel>
          </div>
        </section>
        {seesMoney ? (
        <section className="grid gap-3">
          <h2 className="text-sm font-medium text-muted-foreground">Money</h2>
          <div className="grid items-start gap-4 lg:grid-cols-2">
            <Panel title="Overdue invoices" note="Past their due date and not fully paid" empty="Nothing overdue.">
              {overdue.map(({ doc, balance }) => (
                <Row
                  key={doc.id}
                  href={`/admin/billing/${doc.id}`}
                  title={`${doc.number} · ${doc.billed_to?.name ?? ""}`}
                  late
                  detail={`Was due ${dayName(doc.due_date)}`}
                  aside={<span className="font-medium tabular-nums">{money(balance, doc.currency)}</span>}
                />
              ))}
            </Panel>
            <Panel title="Unpaid balances" note="Agreed fees not yet fully received" empty="Nothing outstanding.">
              {owed.map((o) => {
                const booking = jobs.get(o.jobId) ?? bookings.rows.find((b) => b.id === o.jobId);
                return (
                  <Row
                    key={`${o.jobId}-${o.currency}`}
                    href={projectById.has(o.jobId) ? `/admin/projects/${o.jobId}` : "/admin/finance"}
                    title={projectById.get(o.jobId)?.name ?? booking?.client_name ?? "Booking"}
                    detail={booking ? `Studio booking · ${dayName(booking.starts_at)}` : "Project"}
                    aside={<span className="font-medium tabular-nums">{money(o.amount, o.currency)}</span>}
                  />
                );
              })}
            </Panel>
          </div>
        </section>
        ) : null}
      </div>
    </>
  );
}

export default function TodayPage() {
  return (
    <Suspense fallback={<Skeleton className="m-6 h-96" />}>
      <Today />
    </Suspense>
  );
}
