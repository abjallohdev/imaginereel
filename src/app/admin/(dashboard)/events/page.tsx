import Link from "next/link";
import { Suspense } from "react";
import { CalendarPlus } from "lucide-react";
import { EventsTable } from "@/components/admin/tables/events-table";
import { PageHeader } from "@/components/admin/page-header";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { requireArea } from "@/lib/admin/auth";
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

async function Events() {
  const { supabase } = await requireArea("website");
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
            ) : (
              <EventsTable
                rows={rows.map(({ event, state, popup }) => ({
                  id: event.id,
                  title: eventTitle(event),
                  startsAt: event.startsAt,
                  date: longDate(event.startsAt),
                  venue: event.venue,
                  popup: popup ? "Showing" : "Off",
                  state,
                }))}
              />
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
