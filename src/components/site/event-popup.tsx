"use client";

import { useEffect, useState } from "react";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { eventTitle, longDate, popupEndsAt, type SiteEvent } from "@/lib/events";

/** Once per page load, so moving to a legal page and back doesn't nag. */
let shown = false;

/** Let the hero entrance land before covering it. */
const DELAY_MS = 900;

/**
 * Opens the event flyer when the site loads, if the dashboard has the pop-up switched on,
 * until the chosen end time.
 * The check runs in the browser: the page itself is prerendered, so a build-time date would stick.
 */
export function EventPopup({ event }: { event: SiteEvent }) {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const active = event.popupEnabled && event.flyerUrl && Date.now() < Date.parse(popupEndsAt(event));
    // Someone who pressed "Enquire" on a service came for the form: don't cover it.
    const enquiring = new URLSearchParams(window.location.search).has("service");
    if (shown || enquiring || !active) return;

    let timer: ReturnType<typeof setTimeout> | undefined;
    // Wait for the preloader curtain to lift.
    const schedule = () => {
      if (timer || !document.body.classList.contains("pl-done")) return;
      observer.disconnect();
      timer = setTimeout(() => {
        shown = true;
        setOpen(true);
      }, DELAY_MS);
    };
    const observer = new MutationObserver(schedule);
    observer.observe(document.body, { attributes: true, attributeFilter: ["class"] });
    schedule();

    return () => {
      observer.disconnect();
      clearTimeout(timer);
    };
  }, [event]);

  function showDetails() {
    setOpen(false);
    // After the dialog has released the page, use the nav link the motion engine glides with.
    setTimeout(
      () => document.querySelector<HTMLAnchorElement>('.desktop-nav a[href="#event"]')?.click(),
      200,
    );
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent className="flyer-dialog event-popup" showCloseButton>
        <DialogTitle className="sr-only">
          {eventTitle(event)}
        </DialogTitle>
        <DialogDescription className="sr-only">
          {longDate(event.startsAt)}, {event.venue}. {event.welcome}
        </DialogDescription>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={event.flyerUrl} alt={`${eventTitle(event)} flyer`} />
        <button type="button" className="event-popup-cta" onClick={showDetails}>
          Event details ↗
        </button>
      </DialogContent>
    </Dialog>
  );
}
