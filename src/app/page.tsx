import { Analytics } from "@/components/site/analytics";
import { Preloader } from "@/components/site/preloader";
import { CalendlyProvider } from "@/components/site/calendly";
import { SiteChrome } from "@/components/site/site-chrome";
import { MotionProvider } from "@/components/site/motion-provider";
import { Hero } from "@/components/site/hero";
import { EnquiryChapter } from "@/components/site/enquiry-chapter";
import { CineSection } from "@/components/site/cine-section";
import { EventPopup } from "@/components/site/event-popup";
import { FrontierSection } from "@/components/site/frontier-section";
import { HireSection } from "@/components/site/hire-section";
import { ContactSection } from "@/components/forms/contact-section";
import { DISCIPLINES, PROCESS } from "@/lib/content";

export default function Home() {
  const [film, ...rest] = DISCIPLINES;

  return (
    <CalendlyProvider>
      <Analytics />
      <Preloader />
      <SiteChrome />
      <div id="smooth-wrapper">
        <div id="smooth-content">
          <main id="top">
            <Hero />
            <EnquiryChapter />
            <FrontierSection />
            <CineSection {...film} />
            {rest.map((d) => (
              <CineSection key={d.id} {...d} />
            ))}
            <CineSection {...PROCESS} centered />
            <HireSection />
            <ContactSection />
          </main>
        </div>
      </div>
      <MotionProvider />
      <EventPopup />
    </CalendlyProvider>
  );
}
