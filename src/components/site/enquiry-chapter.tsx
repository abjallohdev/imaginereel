import { EnquiryCard } from "@/components/forms/enquiry-card";
import type { SiteEvent } from "@/lib/events";
import { imageSet, type SectionValues } from "@/lib/site-content";

/**
 * The enquiry card: on DESKTOP this chapter overlays the hero (same grid cell); on MOBILE
 * it is its own one-viewport chapter after the hero.
 */
export function EnquiryChapter({
  content,
  email,
  event,
}: {
  content: SectionValues;
  email: string;
  event: SiteEvent | null;
}) {
  const image = imageSet(content.image);
  return (
    <section className="form-chapter chapter" id="enquire" aria-label="Enquiry">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        loading="lazy"
        decoding="async"
        className="form-bg"
        src={image.src}
        srcSet={image.srcSet}
        style={{ objectPosition: `${content.focus} center` }}
        sizes="(max-width:800px) 100vw, 4000px"
        alt=""
        aria-hidden="true"
      />
      <div className="form-shade" />
      <EnquiryCard event={event} email={email} />
    </section>
  );
}
