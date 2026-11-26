import { EnquiryCard } from "@/components/forms/enquiry-card";
import type { SiteEvent } from "@/lib/events";

/**
 * The enquiry card: on DESKTOP this chapter overlays the hero (same grid cell); on MOBILE
 * it is its own one-viewport chapter after the hero.
 */
export function EnquiryChapter({ event }: { event: SiteEvent | null }) {
  return (
    <section className="form-chapter chapter" id="enquire" aria-label="Enquiry">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        loading="lazy"
        decoding="async"
        className="form-bg"
        src="/assets/enquire.jpg"
        srcSet="/assets/mobile/enquire.jpg 1200w, /assets/enquire.jpg 2560w"
        sizes="(max-width:800px) 100vw, 4000px"
        alt=""
        aria-hidden="true"
      />
      <div className="form-shade" />
      <EnquiryCard event={event} />
    </section>
  );
}
