import { HERO } from "@/lib/content";
import { eventTitle, shortDate, type SiteEvent } from "@/lib/events";

/**
 * Hero: a full-bleed still with a slow drift. To use a showreel, swap the <img> elements for
 * <video className="hero-image hero-media-video" …> (desktop) and "hero-media-mobile" (phones);
 * the preloader waits for those classes automatically if they carry a `data-hero-intro`.
 */
export function Hero({ event }: { event: SiteEvent | null }) {
  return (
    <section className="hero chapter" aria-labelledby="hero-title">
      {/* eslint-disable @next/next/no-img-element */}
      <img className="hero-image hero-still" src="/assets/hero.jpg" alt="" aria-hidden="true" />
      <img
        className="hero-image hero-media-img"
        src="/assets/mobile/hero.jpg"
        alt="Stage lights falling through haze"
      />
      {/* eslint-enable @next/next/no-img-element */}
      <div className="hero-shade" />
      <div className="scanlines" />
      <div className="hero-copy">
        <p className="eyebrow light">{HERO.eyebrow}</p>
        <h1 id="hero-title">
          {HERO.heading[0]}
          <br />
          <em>{HERO.heading[1]}</em>
        </h1>
        <div className="hero-bottom">
          <div>
            <p>
              {HERO.intro[0]}
              <br />
              {HERO.intro[1]}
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
