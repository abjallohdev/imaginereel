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
import { SITE } from "@/lib/content";
import { getSiteContent } from "@/lib/current-content";
import { getCurrentEvent } from "@/lib/current-event";
import { getShowcase } from "@/lib/current-showcase";
import { eventTitle, type SiteEvent } from "@/lib/events";
import { toLines, type SectionKey } from "@/lib/site-content";

const CHAPTERS = [
  ["film", "Film & video"],
  ["sound", "Audio & podcasts"],
  ["stills", "Photo & content"],
  ["process", "The process"],
] as const satisfies readonly (readonly [SectionKey, string])[];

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
  const [event, content, showcase] = await Promise.all([getCurrentEvent(), getSiteContent(), getShowcase()]);
  const { email, location } = content.contact;

  // The event takes chapter 01 when there is one; the rest number on from there.
  const first = event ? 2 : 1;
  const num = (i: number) => String(first + i).padStart(2, "0");
  const pages = [
    ...(showcase.work.length ? [{ href: "/work" as const, label: "Work" }] : []),
    ...(showcase.services.length ? [{ href: "/services" as const, label: "Services" }] : []),
  ];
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
      <SiteChrome
        eventName={event ? eventTitle(event) : null}
        location={location}
        email={email}
        pages={pages}
      />
      <div id="smooth-wrapper">
        <div id="smooth-content">
          <main id="top">
            <Hero content={content.hero} event={event} />
            <EnquiryChapter content={content.enquiry} email={email} event={event} />
            {event ? <EventSection event={event} /> : null}
            {CHAPTERS.map(([key, title], i) => {
              const c = content[key];
              return (
                <CineSection
                  key={key}
                  id={key}
                  plate={{ num: num(i), title }}
                  image={{ src: c.image, alt: c.alt, mobilePos: `${c.focus} center` }}
                  eyebrow={c.eyebrow}
                  heading={[c.line1, c.line2]}
                  lede={c.lede}
                  centered={key === "process"}
                  figs={
                    key === "process"
                      ? toLines(c.steps).map((label, n) => ({ value: String(n + 1), label }))
                      : undefined
                  }
                />
              );
            })}
            <HireSection num={num(CHAPTERS.length)} content={content.hire} />
            <ContactSection
              content={content.contact}
              services={showcase.services.map(({ name, category }) => ({ name, category }))}
            />
          </main>
        </div>
      </div>
      <MotionProvider />
      {event ? <EventPopup event={event} /> : null}
    </CalendlyProvider>
  );
}
