"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { CALENDLY_URL } from "@/lib/content";
import { track } from "@/lib/tracking";

type Prefill = { name?: string; email?: string };
type Ctx = { open: (prefill?: Prefill) => void };

const CalendlyContext = createContext<Ctx>({ open: () => {} });
export const useCalendly = () => useContext(CalendlyContext);

/**
 * Discovery-call booking in a shadcn Dialog. The Calendly page only loads on first
 * intent (the site ships no third-party weight to visitors who never book).
 */
export function CalendlyProvider({ children }: { children: React.ReactNode }) {
  const [isOpen, setOpen] = useState(false);
  const [src, setSrc] = useState<string | null>(null);

  const open = useCallback((prefill?: Prefill) => {
    if (!CALENDLY_URL) {
      // No booking link configured: go to the contact chapter. The motion engine binds its
      // glide to the links already on the page, so click the real nav link.
      document.querySelector<HTMLAnchorElement>('.desktop-nav a[href="#contact"]')?.click();
      return;
    }
    const q = new URLSearchParams({
      hide_gdpr_banner: "1",
      background_color: "ffffff",
      text_color: "1e211d",
      primary_color: "1e211d",
      embed_type: "PopupWidget",
      embed_domain: window.location.hostname,
    });
    if (prefill?.name) q.set("name", prefill.name);
    if (prefill?.email) q.set("email", prefill.email);
    setSrc(`${CALENDLY_URL}?${q.toString()}`);
    setOpen(true);
  }, []);

  // A completed booking posts calendly.event_scheduled — the ad-attribution half.
  useEffect(() => {
    const onMessage = (e: MessageEvent) => {
      if (
        typeof e.origin === "string" &&
        /^https:\/\/([a-z0-9-]+\.)?calendly\.com$/.test(e.origin) &&
        (e.data as { event?: string } | null)?.event === "calendly.event_scheduled"
      ) {
        track("book_appointment");
      }
    };
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, []);

  const value = useMemo(() => ({ open }), [open]);

  return (
    <CalendlyContext.Provider value={value}>
      {children}
      <Dialog open={isOpen} onOpenChange={setOpen}>
        <DialogContent className="calendly-dialog" showCloseButton>
          <DialogTitle className="sr-only">Book a discovery call</DialogTitle>
          <DialogDescription className="sr-only">
            Choose a time to talk with a producer.
          </DialogDescription>
          {src ? <iframe src={src} title="Book a discovery call" /> : null}
        </DialogContent>
      </Dialog>
    </CalendlyContext.Provider>
  );
}
