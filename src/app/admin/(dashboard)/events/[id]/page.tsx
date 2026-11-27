import { notFound } from "next/navigation";
import { Suspense } from "react";
import { z } from "zod";
import { EventForm } from "@/components/admin/event-form";
import { PageHeader } from "@/components/admin/page-header";
import { Skeleton } from "@/components/ui/skeleton";
import { requireArea } from "@/lib/admin/auth";
import { eventTitle, fromRow, longDate, toValues, type EventRow } from "@/lib/events";

type Params = Promise<{ id: string }>;

async function EditEvent({ params }: { params: Params }) {
  const { supabase } = await requireArea("website");
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();

  const { data } = await supabase.from("events").select("*").eq("id", id).maybeSingle();
  if (!data) notFound();
  const event = fromRow(data as EventRow);

  return (
    <>
      <PageHeader
        crumbs={[{ label: "Events", href: "/admin/events" }, { label: eventTitle(event) }]}
        title={eventTitle(event)}
        description={longDate(event.startsAt)}
      />
      <EventForm key={event.id} id={event.id} initial={toValues(event)} />
    </>
  );
}

export default function EditEventPage({ params }: { params: Params }) {
  return (
    <Suspense fallback={<Skeleton className="m-6 h-96" />}>
      <EditEvent params={params} />
    </Suspense>
  );
}
