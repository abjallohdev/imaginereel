"use client";

import { HIRE, HIRE_TYPE } from "@/lib/content";
import { requestEnquiryType } from "@/lib/enquiry-intent";
import { Eyebrow, SectionNumber } from "./parts";

/** Renting the space to other companies and professionals. */
export function HireSection({ num }: { num: string }) {
  return (
    <section className="place section-pad chapter chapter-ink" id="hire">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        loading="lazy"
        decoding="async"
        className="place-bg"
        src="/assets/studio.jpg"
        srcSet="/assets/mobile/studio.jpg 1200w, /assets/studio.jpg 2560w"
        sizes="(max-width:800px) 100vw, 4000px"
        alt="Warm light across a studio floor"
      />
      <div className="place-shade" />
      <SectionNumber num={num} title="Space hire" />
      <div className="place-grid">
        <div className="reveal">
          <Eyebrow>{HIRE.eyebrow}</Eyebrow>
          <h2>
            {HIRE.heading[0]}
            <br />
            <em>{HIRE.heading[1]}</em>
          </h2>
        </div>
        <div className="place-copy reveal">
          <p>{HIRE.intro}</p>
          <ul>
            {HIRE.uses.map((use) => (
              <li key={use}>{use}</li>
            ))}
          </ul>
          {/* A real anchor, so the motion engine's chapter glide picks it up. */}
          <a className="hire-cta" href="#contact" onClick={() => requestEnquiryType(HIRE_TYPE)}>
            {HIRE.cta} ↗
          </a>
        </div>
      </div>
      <div className="location-line reveal">
        <span>SHOOT</span>
        <i />
        <span>RECORD</span>
        <i />
        <span>CREATE</span>
      </div>
    </section>
  );
}
