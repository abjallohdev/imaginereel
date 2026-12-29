"use client";

import { HIRE_TYPE } from "@/lib/content";
import { imageSet, SECTIONS, toLines, type SectionValues } from "@/lib/site-content";
import { requestEnquiryType } from "@/lib/enquiry-intent";
import { Eyebrow, SectionNumber } from "./parts";
import { StageLights } from "./stage-lights";

/** Renting the space to other companies and professionals. */
export function HireSection({ num, content }: { num: string; content: SectionValues }) {
  const image = imageSet(content.image);
  return (
    <section className="place section-pad chapter chapter-ink" id="hire">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        loading="lazy"
        decoding="async"
        className="place-bg"
        src={image.src}
        srcSet={image.srcSet}
        style={{ objectPosition: `${content.focus} center` }}
        sizes="(max-width:800px) 100vw, 4000px"
        alt={content.alt}
      />
      {/* A photo uploaded in the dashboard is shown instead of the drawn lights. */}
      {content.image === SECTIONS.hire.fields.find((f) => f.name === "image")?.default ? <StageLights /> : null}
      <div className="place-shade" />
      <SectionNumber num={num} title="Space hire" />
      <div className="place-grid">
        <div className="reveal">
          {content.eyebrow ? <Eyebrow>{content.eyebrow}</Eyebrow> : null}
          <h2>
            {content.line1}
            <br />
            <em>{content.line2}</em>
          </h2>
        </div>
        <div className="place-copy reveal">
          <p>{content.lede}</p>
          <ul>
            {toLines(content.uses).map((use) => (
              <li key={use}>{use}</li>
            ))}
          </ul>
          {/* A real anchor, so the motion engine's chapter glide picks it up. */}
          <a className="hire-cta" href="#contact" onClick={() => requestEnquiryType(HIRE_TYPE)}>
            Enquire about hire ↗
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
