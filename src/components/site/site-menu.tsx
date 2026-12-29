import { getSiteContent } from "@/lib/current-content";
import { getCurrentEvent } from "@/lib/current-event";
import { getShowcase } from "@/lib/current-showcase";
import { eventTitle } from "@/lib/events";
import { CalendlyProvider } from "./calendly";
import { SiteChrome } from "./site-chrome";

/** The one menu every public page uses, filled from the dashboard. */
export async function SiteMenu({ path }: { path: Parameters<typeof SiteChrome>[0]["path"] }) {
  const [event, { contact, social }, showcase] = await Promise.all([getCurrentEvent(), getSiteContent(), getShowcase()]);
  const pages = [
    ...(showcase.work.length + showcase.testimonials.length ? [{ href: "#work" as const, label: "Work" }] : []),
    ...(showcase.services.length ? [{ href: "#services" as const, label: "Services" }] : []),
  ];
  const menu = (
    <SiteChrome
      path={path}
      eventName={event ? eventTitle(event) : null}
      location={contact.location}
      email={contact.email}
      social={social}
      pages={pages}
    />
  );
  // The home page already has the booking dialog around everything on it.
  return path === "/" ? menu : <CalendlyProvider>{menu}</CalendlyProvider>;
}
