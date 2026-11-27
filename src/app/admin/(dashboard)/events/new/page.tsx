import { Suspense } from "react";
import { EventForm } from "@/components/admin/event-form";
import { PageHeader } from "@/components/admin/page-header";
import { Skeleton } from "@/components/ui/skeleton";
import { requireArea } from "@/lib/admin/auth";
import { emptyEvent } from "@/lib/events";

async function NewEvent() {
  await requireArea("website");
  return (
    <>
      <PageHeader
        crumbs={[{ label: "Events", href: "/admin/events" }, { label: "New" }]}
        title="New event"
        description="It stays private until you switch on Published."
      />
      <EventForm id={null} initial={emptyEvent} />
    </>
  );
}

export default function NewEventPage() {
  return (
    <Suspense fallback={<Skeleton className="m-6 h-96" />}>
      <NewEvent />
    </Suspense>
  );
}
