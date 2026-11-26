import Link from "next/link";
import { Suspense } from "react";
import { CalendarPlus, CalendarDays } from "lucide-react";
import { PageHeader } from "@/components/admin/page-header";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { requireAdmin } from "@/lib/admin/auth";
import { eventTitle, fromRow, longDate, popupEndsAt, type EventRow, type SiteEvent } from "@/lib/events";

function states(events: SiteEvent[]) {
  const now = new Date().getTime();
  // The same rule the website uses: the earliest published event that hasn't ended.
  const live = events
    .filter((e) => e.published && Date.parse(e.endsAt) > now)
    .sort((a, b) => Date.parse(a.startsAt) - Date.parse(b.startsAt))[0];

  return events.map((e) => {
    const ended = Date.parse(e.endsAt) <= now;
    return {
      event: e,
      state: ended ? "Ended" : !e.published ? "Draft" : e.id === live?.id ? "On the website" : "Queued",
      popup: e.id === live?.id && e.popupEnabled && Date.parse(popupEndsAt(e)) > now,
    };
  });
}

const STYLE: Record<string, string> = {
  "On the website": "bg-emerald-100 text-emerald-900 dark:bg-emerald-400/15 dark:text-emerald-300",
  Queued: "bg-sky-100 text-sky-900 dark:bg-sky-400/15 dark:text-sky-300",
  Draft: "bg-amber-100 text-amber-900 dark:bg-amber-400/15 dark:text-amber-300",
  Ended: "bg-muted text-muted-foreground",
};

async function Events() {
  const { supabase } = await requireAdmin();
  const { data, error } = await supabase.from("events").select("*").order("starts_at", { ascending: false });
  const rows = states(((data ?? []) as EventRow[]).map(fromRow));

  return (
    <>
      <PageHeader
        crumbs={[{ label: "Website", href: "/admin/website" }, { label: "Events" }]}
        title="Events"
        description="What the website promotes, and when the flyer pops up."
        actions={
          error ? null : (
            <Link href="/admin/events/new" className={buttonVariants()}>
              <CalendarPlus />
              New event
            </Link>
          )
        }
      />
      <div className="p-4 md:p-6">
        <Card>
          <CardContent>
            {error ? (
              <p className="py-6">
                The events table isn’t set up yet. Run <code>supabase/002-events.sql</code> in the Supabase SQL
                editor, then reload. Until then the website shows the built-in event.
              </p>
            ) : rows.length === 0 ? (
              <div className="grid justify-items-center gap-2 py-14 text-muted-foreground">
                <CalendarDays className="size-8" />
                <p>No events yet. The website shows no event section.</p>
              </div>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Event</TableHead>
                    <TableHead className="hidden md:table-cell">Venue</TableHead>
                    <TableHead className="hidden lg:table-cell">Pop-up</TableHead>
                    <TableHead className="text-right">Status</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {rows.map(({ event, state, popup }) => (
                    <TableRow key={event.id} className="relative">
                      <TableCell>
                        <Link href={`/admin/events/${event.id}`} className="block font-medium after:absolute after:inset-0">
                          {eventTitle(event)}
                        </Link>
                        <span className="block text-xs text-muted-foreground">{longDate(event.startsAt)}</span>
                      </TableCell>
                      <TableCell className="hidden md:table-cell">{event.venue}</TableCell>
                      <TableCell className="hidden lg:table-cell">{popup ? "Showing" : "Off"}</TableCell>
                      <TableCell className="text-right">
                        <Badge variant="secondary" className={STYLE[state]}>
                          {state}
                        </Badge>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>
      </div>
    </>
  );
}

export default function EventsPage() {
  return (
    <Suspense fallback={<Skeleton className="m-6 h-96" />}>
      <Events />
    </Suspense>
  );
}
