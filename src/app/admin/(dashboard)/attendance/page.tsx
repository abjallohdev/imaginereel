import Link from "next/link";
import { Suspense } from "react";
import { ChevronLeft, ChevronRight, Plus } from "lucide-react";
import { LinkTabs } from "@/components/admin/link-tabs";
import { PageHeader } from "@/components/admin/page-header";
import { AutoRefresh, EntryDialog, LoginControls, PairScreen, RemoveScreen } from "@/components/attendance/manage";
import { Empty, Tag } from "@/components/studio/bits";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { requireArea } from "@/lib/admin/auth";
import { formatWhen } from "@/lib/admin/leads";
import { attendanceClient, overview, type Shift } from "@/lib/attendance/data";
import { addDays, clock, dayMonth, dayName, isoDay, parseDay } from "@/lib/studio/dates";

type Search = Promise<{ day?: string; view?: string }>;
type Data = Awaited<ReturnType<typeof overview>>;

async function Setup({ data }: { data: Data }) {
  const db = attendanceClient();
  const [screens, emails] = await Promise.all([
    db.from("attendance_screens").select("id,name,created_at,last_seen_at").order("created_at"),
    Promise.all(
      data.people.map(async (p) => {
        const [{ data: found }, { data: member }] = await Promise.all([
          db.auth.admin.getUserById(p.user_id),
          db.from("admins").select("user_id").eq("user_id", p.user_id).maybeSingle(),
        ]);
        return [p.crew_id, { email: found.user?.email ?? "", member: Boolean(member), type: p.employment }] as const;
      }),
    ),
  ]);
  const logins = new Map(emails);
  const crew = data.crew.filter((c) => c.active || logins.has(c.id));

  return (
    <>
      <Card className="min-w-0">
        <CardHeader>
          <CardTitle>Who can clock in</CardTitle>
          <CardDescription>
            People come from the Crew list. A new login can only clock in. If the email belongs to a dashboard account, that
            account is used.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {crew.length ? (
            <ul className="divide-y">
              {crew.map((c) => (
                <li key={c.id} className="flex flex-wrap items-center justify-between gap-2 py-3">
                  <div className="min-w-0">
                    <p className="font-medium">{c.name}</p>
                    <p className="text-sm break-all text-muted-foreground">
                      {logins.get(c.id)?.email ?? "No login yet"}
                      {logins.get(c.id)?.member ? " · dashboard account" : ""}
                    </p>
                  </div>
                  <LoginControls crewId={c.id} name={c.name} login={logins.get(c.id) ?? null} />
                </li>
              ))}
            </ul>
          ) : (
            <Empty action={<Link href="/admin/schedule" className={buttonVariants()}>Add people to the Crew list</Link>}>
              Nobody is on the Crew list yet.
            </Empty>
          )}
        </CardContent>
      </Card>

      <Card className="min-w-0">
        <CardHeader>
          <CardTitle>Studio screen</CardTitle>
          <CardDescription>
            Open this page on the tablet that will stay at the studio, and set it up from there. It will show only the code,
            and you will be signed out on it.
          </CardDescription>
        </CardHeader>
        <CardContent className="grid gap-3">
          {(screens.data ?? []).map((s) => (
            <div key={s.id} className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-sm">
                <span className="font-medium">{s.name}</span>{" "}
                <span className="text-muted-foreground">
                  {s.last_seen_at ? `last seen ${formatWhen(s.last_seen_at)}` : "not opened yet"}
                </span>
              </p>
              <RemoveScreen id={s.id} name={s.name} />
            </div>
          ))}
          <PairScreen />
        </CardContent>
      </Card>
    </>
  );
}

async function Attendance({ searchParams }: { searchParams: Search }) {
  const { can } = await requireArea("attendance");
  const isAdmin = can("admin");
  const params = await searchParams;
  const view = params.view === "setup" && isAdmin ? "setup" : "day";
  const today = isoDay(new Date());
  const day = parseDay(params.day) ?? parseDay(today)!;
  const data = await overview(day);

  if (data.failed) {
    return (
      <p className="m-4 rounded-lg border bg-card p-6 md:m-6">
        Attendance isn’t set up yet. Run <code>supabase/013-attendance.sql</code> in the Supabase SQL editor, then reload.
      </p>
    );
  }

  const name = new Map(data.crew.map((c) => [c.id, c.name]));
  const type = new Map(data.people.map((p) => [p.crew_id, p.employment]));
  const people = data.crew.filter((c) => c.active).map((c) => ({ value: c.id, label: c.name }));
  const stale = new Set(data.check.map((s) => s.id));
  // One phone used by two different people on the same day.
  const owners = new Map<string, Set<string>>();
  for (const s of data.shifts) {
    for (const device of [s.in_device, s.out_device]) {
      if (device) owners.set(device, (owners.get(device) ?? new Set()).add(s.crew_id));
    }
  }
  const shared = (s: Shift) => [s.in_device, s.out_device].some((d) => d && (owners.get(d)?.size ?? 0) > 1);
  const edit = (s: Shift, label: string) => (
    <EntryDialog
      key={s.id}
      people={people}
      entry={{ id: s.id, crew_id: s.crew_id, who: name.get(s.crew_id) ?? "—", clock_in: s.clock_in, clock_out: s.clock_out }}
      trigger={<Button size="sm" variant="outline" aria-label={`${label} ${name.get(s.crew_id)}`} />}
    >
      {label}
    </EntryDialog>
  );
  const how = (by: string | null) => (by === "manager" ? " (manager)" : "");
  const href = (to: Date) => `/admin/attendance?day=${isoDay(to)}`;

  return (
    <>
      <AutoRefresh />
      <PageHeader
        crumbs={[{ label: "Attendance" }]}
        title="Attendance"
        description={view === "setup" ? "Logins and the studio screen." : "Who is in, and each day’s clock-ins. Times are GMT."}
        actions={
          view === "day" ? (
            <EntryDialog people={people} day={isoDay(day)} trigger={<Button />}>
              <Plus />
              Add entry
            </EntryDialog>
          ) : null
        }
      />
      <div className="grid min-w-0 gap-4 p-4 md:p-6">
        {isAdmin ? (
          <LinkTabs
            label="Attendance"
            value={view}
            items={[
              { value: "day", label: "Day", href: "/admin/attendance" },
              { value: "setup", label: "Setup", href: "/admin/attendance?view=setup" },
            ]}
          />
        ) : null}
        {view === "setup" ? (
          <Setup data={data} />
        ) : (
          <>
            <Card className="min-w-0">
              <CardHeader>
                <CardTitle>In the building now ({data.inNow.length})</CardTitle>
                <CardDescription>Staff who have clocked in and not out. Visitors aren’t included.</CardDescription>
              </CardHeader>
              <CardContent>
                {data.inNow.length ? (
                  <ul className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
                    {data.inNow.map((s) => (
                      <li key={s.id} className="rounded-lg border p-3">
                        <p className="font-medium">{name.get(s.crew_id) ?? "—"}</p>
                        <p className="text-sm text-muted-foreground">
                          {type.get(s.crew_id) === "salaried" ? "Salaried" : "Freelance"} · since {clock(s.clock_in)}
                        </p>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <Empty>Nobody is clocked in.</Empty>
                )}
              </CardContent>
            </Card>

            {data.check.length ? (
              <Card className="min-w-0 border-amber-500/50">
                <CardHeader>
                  <CardTitle>Check ({data.check.length})</CardTitle>
                  <CardDescription>Clocked in over 12 hours ago with no clock-out. Add the time they left.</CardDescription>
                </CardHeader>
                <CardContent>
                  <ul className="divide-y">
                    {data.check.map((s) => (
                      <li key={s.id} className="flex items-center justify-between gap-2 py-2 text-sm">
                        <span>
                          <span className="font-medium">{name.get(s.crew_id) ?? "—"}</span> · in {dayMonth(s.clock_in)}{" "}
                          {clock(s.clock_in)}
                        </span>
                        {edit(s, "Fix")}
                      </li>
                    ))}
                  </ul>
                </CardContent>
              </Card>
            ) : null}

            <Card className="min-w-0">
              <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2">
                <CardTitle>{dayName(day)}</CardTitle>
                <div className="flex gap-2">
                  <Link href={href(addDays(day, -1))} aria-label="Previous day" className={buttonVariants({ variant: "outline", size: "icon" })}>
                    <ChevronLeft />
                  </Link>
                  <Link href="/admin/attendance" className={buttonVariants({ variant: "outline" })}>
                    Today
                  </Link>
                  <Link href={href(addDays(day, 1))} aria-label="Next day" className={buttonVariants({ variant: "outline", size: "icon" })}>
                    <ChevronRight />
                  </Link>
                </div>
              </CardHeader>
              <CardContent>
                {data.shifts.length ? (
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Name</TableHead>
                        <TableHead>Type</TableHead>
                        <TableHead>In</TableHead>
                        <TableHead>Out</TableHead>
                        <TableHead>Notes</TableHead>
                        <TableHead>
                          <span className="sr-only">Actions</span>
                        </TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {data.shifts.map((s) => (
                        <TableRow key={s.id}>
                          <TableCell className="font-medium">{name.get(s.crew_id) ?? "—"}</TableCell>
                          <TableCell>{type.get(s.crew_id) === "salaried" ? "Salaried" : type.has(s.crew_id) ? "Freelance" : "—"}</TableCell>
                          <TableCell className="tabular-nums">
                            {clock(s.clock_in)}
                            {how(s.in_by)}
                          </TableCell>
                          <TableCell className="tabular-nums">
                            {s.clock_out ? (
                              `${clock(s.clock_out)}${how(s.out_by)}`
                            ) : stale.has(s.id) ? (
                              <Tag value="pending" label="No clock-out" />
                            ) : (
                              <Tag value="active" label="Still in" />
                            )}
                          </TableCell>
                          <TableCell className="max-w-64 whitespace-normal">
                            {shared(s) ? <Tag value="overdue" label="Phone also used by someone else" /> : null}
                            {s.note ? (
                              <span className="block text-xs text-muted-foreground">
                                {s.note} — {s.edited_by}
                              </span>
                            ) : null}
                          </TableCell>
                          <TableCell className="text-right">{edit(s, "Edit")}</TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                ) : (
                  <Empty>No clock-ins on this day.</Empty>
                )}
              </CardContent>
            </Card>
          </>
        )}
      </div>
    </>
  );
}

export default function AttendanceAdminPage({ searchParams }: { searchParams: Search }) {
  return (
    <Suspense fallback={<Skeleton className="m-6 h-96" />}>
      <Attendance searchParams={searchParams} />
    </Suspense>
  );
}
