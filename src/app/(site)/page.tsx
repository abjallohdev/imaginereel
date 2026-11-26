import { Analytics } from "@/components/site/analytics";
import { Preloader } from "@/components/site/preloader";
import { CalendlyProvider } from "@/components/site/calendly";
import { SiteChrome } from "@/components/site/site-chrome";
import { MotionProvider } from "@/components/site/motion-provider";
import { Hero } from "@/components/site/hero";
import { EnquiryChapter } from "@/components/site/enquiry-chapter";
import { CineSection } from "@/components/site/cine-section";
import { EventPopup } from "@/components/site/event-popup";
import { EventSection } from "@/components/site/event-section";
import { HireSection } from "@/components/site/hire-section";
import { ContactSection } from "@/components/forms/contact-section";
import { DISCIPLINES, PROCESS, SITE, type Discipline } from "@/lib/content";
import { getCurrentEvent } from "@/lib/current-event";
import { eventTitle, type SiteEvent } from "@/lib/events";

const eventJsonLd = (event: SiteEvent) => ({
  "@context": "https://schema.org",
  "@type": "Event",
  name: [eventTitle(event), event.tagline].filter(Boolean).join(": "),
  description: event.summary,
  startDate: event.startsAt,
  endDate: event.endsAt,
  isAccessibleForFree: /free/i.test(event.entry),
  image: event.flyerUrl ? new URL(event.flyerUrl, SITE.origin).href : undefined,
  location: { "@type": "Place", name: event.venue, address: { "@type": "PostalAddress", addressCountry: "SL" } },
  organizer: { "@type": "Organization", name: SITE.name, url: SITE.origin },
});

export default async function Home() {
  const event = await getCurrentEvent();

  // The event takes chapter 01 when there is one; the rest number on from there.
  const first = event ? 2 : 1;
  const num = (i: number) => String(first + i).padStart(2, "0");
  const numbered = (d: Discipline, i: number) => ({ ...d, plate: { ...d.plate, num: num(i) } });
  const chapters = [...DISCIPLINES, PROCESS];

  return (
    <CalendlyProvider>
      <Analytics />
      {event ? (
        <script
          type="application/ld+json"
          // Escape "<" so dashboard text can never close the script element.
          dangerouslySetInnerHTML={{ __html: JSON.stringify(eventJsonLd(event)).replace(/</g, "\\u003c") }}
        />
      ) : null}
      <Preloader />
      <SiteChrome eventName={event ? eventTitle(event) : null} />
      <div id="smooth-wrapper">
        <div id="smooth-content">
          <main id="top">
            <Hero event={event} />
            <EnquiryChapter event={event} />
            {event ? <EventSection event={event} /> : null}
            {chapters.map((d, i) => (
              <CineSection key={d.id} {...numbered(d, i)} centered={d.id === PROCESS.id} />
            ))}
            <HireSection num={num(chapters.length)} />
            <ContactSection />
          </main>
        </div>
      </div>
      <MotionProvider />
      {event ? <EventPopup event={event} /> : null}
    </CalendlyProvider>
  );
}
