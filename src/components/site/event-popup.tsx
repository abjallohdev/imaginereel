"use client";

import { useEffect, useState } from "react";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { EVENT } from "@/lib/content";

/** Once per page load, so moving to a legal page and back doesn't nag. */
let shown = false;

/** Let the hero entrance land before covering it. */
const DELAY_MS = 900;

/**
 * Opens the event flyer when the site loads, until the event is over (EVENT.endsAt).
 * The check runs in the browser: the page itself is prerendered, so a build-time date would stick.
 */
export function EventPopup() {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (shown || Date.now() >= Date.parse(EVENT.endsAt)) return;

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
  }, []);

  function showDetails() {
    setOpen(false);
    // After the dialog has released the page, use the nav link the motion engine glides with.
    setTimeout(
      () => document.querySelector<HTMLAnchorElement>('.desktop-nav a[href="#frontier"]')?.click(),
      200,
    );
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent className="flyer-dialog event-popup" showCloseButton>
        <DialogTitle className="sr-only">
          {EVENT.name} {EVENT.edition}: {EVENT.tagline}
        </DialogTitle>
        <DialogDescription className="sr-only">
          {EVENT.date}, {EVENT.venue}. {EVENT.welcome}
        </DialogDescription>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={EVENT.flyer} alt="Frontier 1.0 event flyer" />
        <button type="button" className="event-popup-cta" onClick={showDetails}>
          Event details ↗
        </button>
      </DialogContent>
    </Dialog>
  );
}
