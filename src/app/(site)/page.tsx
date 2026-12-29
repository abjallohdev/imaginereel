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
import { ServicesSection, WorkSection } from "@/components/site/rail-sections";
import { SoundBackdrop, SoundButton, SoundProvider } from "@/components/site/sound-visualizer";
import { Bokeh } from "@/components/site/bokeh";
import { FilmLight } from "@/components/site/film-light";
import { ShutterBackdrop, ShutterButton } from "@/components/site/shutter";
import { ContactSection } from "@/components/forms/contact-section";
import { SITE } from "@/lib/content";
import { getSiteContent } from "@/lib/current-content";
import { getCurrentEvent } from "@/lib/current-event";
import { getShowcase } from "@/lib/current-showcase";
import { eventTitle, type SiteEvent } from "@/lib/events";
import { SECTIONS, toLines, type SectionKey } from "@/lib/site-content";

const CHAPTERS = [
  ["film", "Film & video"],
  ["sound", "Audio & podcasts"],
  ["stills", "Photo & content"],
  ["process", "The process"],
] as const satisfies readonly (readonly [SectionKey, string])[];

// The frames take turns, so a run of them doesn't read as one long left column.
const ALIGN: Partial<Record<SectionKey, "center" | "right">> = { sound: "center", stills: "right", process: "center" };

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

  const hasWork = showcase.work.length + showcase.testimonials.length > 0;
  const hasServices = showcase.services.length > 0;

  // Sections are numbered in the order they appear; the event takes 01 when there is one.
  let count = event ? 1 : 0;
  const num = () => String(++count).padStart(2, "0");
  const cine = ([key, title]: (typeof CHAPTERS)[number]) => {
    const c = content[key];
    // A photo uploaded in the dashboard is shown instead of a drawn background.
    const drawn = c.image === SECTIONS[key].fields.find((f) => f.name === "image")?.default;
    const section = (
      <CineSection
        key={key}
        id={key}
        plate={{ num: num(), title }}
        image={{ src: c.image, alt: c.alt, mobilePos: `${c.focus} center` }}
        eyebrow={c.eyebrow}
        heading={[c.line1, c.line2]}
        lede={c.lede}
        align={ALIGN[key]}
        figs={key === "process" ? toLines(c.steps).map((label, n) => ({ value: String(n + 1), label })) : undefined}
        backdrop={
          key === "film" ? (
            <FilmLight />
          ) : key === "stills" ? (
            <ShutterBackdrop />
          ) : key === "sound" && drawn ? (
            <SoundBackdrop />
          ) : key === "process" && drawn ? (
            <Bokeh />
          ) : undefined
        }
      >
        {key === "sound" ? <SoundButton /> : key === "stills" ? <ShutterButton /> : null}
      </CineSection>
    );
    return key === "sound" ? <SoundProvider key={key}>{section}</SoundProvider> : section;
  };
  const [film, sound, stills, process_] = CHAPTERS;

  const pages = [
    ...(hasWork ? [{ href: "#work" as const, label: "Work" }] : []),
    ...(hasServices ? [{ href: "#services" as const, label: "Services" }] : []),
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
            {[film, sound, stills].map(cine)}
            {hasWork ? <WorkSection num={num()} content={content.work} work={showcase.work} testimonials={showcase.testimonials} /> : null}
            {cine(process_)}
            {hasServices ? <ServicesSection num={num()} content={content.services} services={showcase.services} /> : null}
            <HireSection num={num()} content={content.hire} />
            <ContactSection
              content={content.contact}
              social={content.social}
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
