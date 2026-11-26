import { eventTitle, shortDate, type SiteEvent } from "@/lib/events";
import { imageSet, type SectionValues } from "@/lib/site-content";

/**
 * Hero: a full-bleed still with a slow drift. To use a showreel, swap the <img> elements for
 * <video className="hero-image hero-media-video" …> (desktop) and "hero-media-mobile" (phones);
 * the preloader waits for those classes automatically if they carry a `data-hero-intro`.
 */
export function Hero({ content, event }: { content: SectionValues; event: SiteEvent | null }) {
  const image = imageSet(content.image);

  return (
    <section className="hero chapter" aria-labelledby="hero-title">
      {/* eslint-disable @next/next/no-img-element */}
      <img className="hero-image hero-still" src={image.src} alt="" aria-hidden="true" />
      <img
        className="hero-image hero-media-img"
        src={image.mobile}
        alt={content.alt}
        style={{ objectPosition: `${content.focus} 42%` }}
      />
      {/* eslint-enable @next/next/no-img-element */}
      <div className="hero-shade" />
      <div className="scanlines" />
      <div className="hero-copy">
        <p className="eyebrow light">{content.eyebrow}</p>
        <h1 id="hero-title">
          {content.line1}
          <br />
          <em>{content.line2}</em>
        </h1>
        <div className="hero-bottom">
          <div>
            <p>
              {content.intro1}
              <br />
              {content.intro2}
            </p>
            <a className="hero-brochure" href={event ? "#event" : "#enquire"}>
              {event ? `${eventTitle(event)} · ${shortDate(event.startsAt)}` : "Get in touch"} ↗
            </a>
          </div>
        </div>
      </div>
    </section>
  );
}
