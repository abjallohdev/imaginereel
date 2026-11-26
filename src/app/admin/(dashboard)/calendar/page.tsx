import Link from "next/link";
import { Suspense } from "react";
import { ChevronLeft, ChevronRight, Plus, Settings2, Wallet } from "lucide-react";
import { PageHeader } from "@/components/admin/page-header";
import { Empty, SetupNotice, Tag } from "@/components/studio/bits";
import { RecordDialog } from "@/components/studio/record-dialog";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { requireMember } from "@/lib/admin/auth";
import { readAll } from "@/lib/studio/data";
import { dayName, isoDay, monthGrid, monthName, onDay, parseDay, span } from "@/lib/studio/dates";
import type { Booking, Project, Room } from "@/lib/studio/types";

type Search = Promise<{ month?: string; day?: string; room?: string }>;

async function Calendar({ searchParams }: { searchParams: Search }) {
  const { supabase, role } = await requireMember();
  const params = await searchParams;
  const isAdmin = role === "admin";

  const today = isoDay(new Date());
  const monthParam = /^\d{4}-(0[1-9]|1[0-2])$/.test(params.month ?? "") ? params.month! : null;
  const selected = parseDay(params.day) ?? parseDay(monthParam ? (today.startsWith(monthParam) ? today : `${monthParam}-01`) : today)!;
  const month = monthParam ?? isoDay(selected).slice(0, 7);
  const [year, m] = month.split("-").map(Number);
  const grid = monthGrid(year, m - 1);

  const [rooms, bookings, projects] = await Promise.all([
    readAll<Room>(supabase, "rooms", "name"),
    // Everything that overlaps the weeks on screen.
    readAll<Booking>(supabase, "bookings", "starts_at", (q) =>
      q.lt("starts_at", grid.end.toISOString()).gt("ends_at", grid.start.toISOString()),
    ),
    readAll<Project>(supabase, "projects", "name"),
  ]);
  if (rooms.failed || bookings.failed) return <SetupNotice />;

  const active = rooms.rows.filter((r) => r.active);
  const room = active.find((r) => r.id === params.room);
  const shownRooms = room ? [room] : active;
  const live = bookings.rows.filter((b) => b.status !== "cancelled" && shownRooms.some((r) => r.id === b.room_id));
  const roomName = new Map(rooms.rows.map((r) => [r.id, r.name]));

  const href = (changes: Record<string, string>) => {
    const next = new URLSearchParams({ month, day: isoDay(selected), ...(room ? { room: room.id } : {}), ...changes });
    if (!next.get("room")) next.delete("room");
    return `/admin/calendar?${next}`;
  };
  const shift = (by: number) => {
    const first = isoDay(new Date(Date.UTC(year, m - 1 + by, 1)));
    return href({ month: first.slice(0, 7), day: first });
  };

  const options = {
    room_id: active.map((r) => ({ value: r.id, label: r.name })),
    project_id: projects.rows.map((p) => ({ value: p.id, label: p.name })),
  };
  const day = isoDay(selected);
  const preset = { room_id: room?.id ?? active[0]?.id ?? "", starts_at: `${day}T09:00`, ends_at: `${day}T17:00` };
  // The selected day, including cancelled bookings so nothing disappears from view.
  const dayBookings = bookings.rows.filter((b) => onDay(b.starts_at, b.ends_at, selected));

  return (
    <>
      <PageHeader
        crumbs={[{ label: "Calendar" }]}
        title="Studio calendar"
        description="Which rooms are free, which are booked, and by whom. Times are GMT."
        actions={
          <>
            {active.length ? (
              <RecordDialog name="booking" preset={preset} options={options} trigger={<Button />}>
                <Plus />
                New booking
              </RecordDialog>
            ) : null}
            {isAdmin ? (
              <RecordDialog name="room" trigger={<Button variant="outline" />}>
                <Plus />
                Add room
              </RecordDialog>
            ) : null}
          </>
        }
      />

      {rooms.rows.length === 0 ? (
        <Card className="m-4 md:m-6">
          <CardContent>
            <Empty>
              {isAdmin ? "Add your first room to start taking bookings." : "An admin needs to add the rooms first."}
            </Empty>
          </CardContent>
        </Card>
      ) : (
        <div className="grid items-start gap-4 p-4 md:p-6 xl:grid-cols-3">
          <Card className="min-w-0 xl:col-span-2">
            <CardHeader className="flex flex-col gap-3">
              <div className="flex w-full items-center justify-between gap-2">
                <Link href={shift(-1)} aria-label="Previous month" className={buttonVariants({ variant: "outline", size: "icon" })}>
                  <ChevronLeft />
                </Link>
                <CardTitle className="text-lg">{monthName(grid.days[7])}</CardTitle>
                <Link href={shift(1)} aria-label="Next month" className={buttonVariants({ variant: "outline", size: "icon" })}>
                  <ChevronRight />
                </Link>
              </div>
              <nav aria-label="Room" className="flex flex-wrap gap-1 self-start rounded-lg bg-muted p-1">
                {[{ id: "", name: "All rooms" }, ...active].map((r) => (
                  <Link
                    key={r.id || "all"}
                    href={href({ room: r.id })}
                    aria-current={(room?.id ?? "") === r.id ? "page" : undefined}
                    className="rounded-md px-3 py-1.5 text-sm text-muted-foreground aria-[current=page]:bg-card aria-[current=page]:font-medium aria-[current=page]:text-foreground aria-[current=page]:shadow-sm"
                  >
                    {r.name}
                  </Link>
                ))}
              </nav>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-7 gap-px overflow-hidden rounded-lg border bg-border text-xs">
                {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((d) => (
                  <div key={d} className="bg-muted py-2 text-center font-medium text-muted-foreground">
                    {d}
                  </div>
                ))}
                {grid.days.map((date) => {
                  const iso = isoDay(date);
                  const items = live.filter((b) => onDay(b.starts_at, b.ends_at, date));
                  const taken = new Set(items.map((b) => b.room_id)).size;
                  const full = taken > 0 && taken >= shownRooms.length;
                  const state = taken === 0 ? "Free" : full ? "Booked at some time" : "Some rooms booked";
                  const outside = !iso.startsWith(month);
                  return (
                    <Link
                      key={iso}
                      href={href({ day: iso, month: iso.slice(0, 7) })}
                      scroll={false}
                      aria-label={`${dayName(date)}: ${state}`}
                      aria-current={iso === day ? "date" : undefined}
                      className={`flex min-h-16 min-w-0 flex-col gap-1 p-1.5 aria-[current=date]:ring-2 aria-[current=date]:ring-(--gold) aria-[current=date]:ring-inset sm:min-h-24 ${
                        full ? "bg-rose-50 dark:bg-rose-500/15" : taken ? "bg-amber-50 dark:bg-amber-500/12" : "bg-card"
                      } ${outside ? "opacity-45" : ""}`}
                    >
                      <span className={`self-start rounded-full px-1.5 font-medium ${iso === today ? "bg-primary text-primary-foreground" : ""}`}>
                        {date.getUTCDate()}
                      </span>
                      {items.slice(0, 2).map((b) => (
                        <span
                          key={b.id}
                          className={`hidden truncate rounded px-1 sm:block ${b.status === "tentative" ? "border border-dashed border-amber-500" : "bg-primary text-primary-foreground"}`}
                        >
                          {b.client_name}
                        </span>
                      ))}
                      {items.length > 2 ? <span className="hidden text-muted-foreground sm:block">+{items.length - 2} more</span> : null}
                      {items.length ? (
                        <span className={`mt-auto size-2 rounded-full sm:hidden ${full ? "bg-rose-500" : "bg-amber-500"}`} />
                      ) : null}
                    </Link>
                  );
                })}
              </div>
              <p className="mt-3 flex flex-wrap gap-4 text-xs text-muted-foreground">
                <span className="flex items-center gap-1.5"><i className="size-3 rounded-sm border bg-card" />Free</span>
                <span className="flex items-center gap-1.5"><i className="size-3 rounded-sm bg-amber-100 dark:bg-amber-500/30" />Some rooms booked</span>
                <span className="flex items-center gap-1.5"><i className="size-3 rounded-sm bg-rose-100 dark:bg-rose-500/35" />{room ? "Booked" : "Every room has a booking"}</span>
                <span>Pick a day for exact times. Dashed names are tentative.</span>
              </p>
            </CardContent>
          </Card>

          <Card className="min-w-0">
            <CardHeader>
              <CardTitle>{dayName(selected)}</CardTitle>
              <CardDescription>
                {shownRooms.filter((r) => !live.some((b) => b.room_id === r.id && onDay(b.starts_at, b.ends_at, selected))).length}{" "}
                of {shownRooms.length} {shownRooms.length === 1 ? "room" : "rooms"} free all day
              </CardDescription>
            </CardHeader>
            <CardContent className="grid gap-5">
              {shownRooms.map((r) => {
                const items = dayBookings.filter((b) => b.room_id === r.id);
                return (
                  <section key={r.id} className="grid gap-2">
                    <div className="flex items-center justify-between gap-2">
                      <h2 className="font-medium">{r.name}</h2>
                      <span className="flex items-center gap-1">
                        {isAdmin ? (
                          <RecordDialog name="room" record={r} canDelete trigger={<Button variant="ghost" size="icon-sm" aria-label={`Edit ${r.name}`} />}>
                            <Settings2 />
                          </RecordDialog>
                        ) : null}
                        <RecordDialog name="booking" preset={{ ...preset, room_id: r.id }} options={options} trigger={<Button variant="outline" size="sm" />}>
                          Book
                        </RecordDialog>
                      </span>
                    </div>
                    {items.length === 0 ? (
                      <p className="rounded-lg border border-dashed p-3 text-sm text-muted-foreground">Free all day</p>
                    ) : (
                      items.map((b) => (
                        <div key={b.id} className={`grid gap-1 rounded-lg border p-3 ${b.status === "cancelled" ? "opacity-55" : ""}`}>
                          <div className="flex items-start justify-between gap-2">
                            <p className="font-medium">{b.client_name}</p>
                            <Tag value={b.status} />
                          </div>
                          <p className="text-sm">{span(b.starts_at, b.ends_at)}</p>
                          <p className="text-xs break-words text-muted-foreground">
                            {[b.purpose, b.client_phone, b.client_email].filter(Boolean).join(" · ")}
                          </p>
                          <div className="flex flex-wrap gap-2">
                            <RecordDialog name="booking" record={b} options={options} canDelete={isAdmin} trigger={<Button variant="ghost" size="sm" />}>
                              Edit
                            </RecordDialog>
                            {isAdmin ? (
                              <RecordDialog
                                name="finance"
                                preset={{ kind: "agreed", booking_id: b.id, project_id: b.project_id ?? "", entry_date: b.starts_at.slice(0, 10), category: "Studio hire", description: `${roomName.get(b.room_id)} – ${b.client_name}`.slice(0, 200) }}
                                options={{ project_id: options.project_id, booking_id: [{ value: b.id, label: `${b.client_name}, ${b.starts_at.slice(0, 10)}` }] }}
                                trigger={<Button variant="ghost" size="sm" />}
                              >
                                <Wallet />
                                Add fee or payment
                              </RecordDialog>
                            ) : null}
                          </div>
                        </div>
                      ))
                    )}
                  </section>
                );
              })}
            </CardContent>
          </Card>
        </div>
      )}
    </>
  );
}

export default function CalendarPage({ searchParams }: { searchParams: Search }) {
  return (
    <Suspense fallback={<Skeleton className="m-6 h-96" />}>
      <Calendar searchParams={searchParams} />
    </Suspense>
  );
}
