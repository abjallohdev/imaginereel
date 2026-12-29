import type { ReactNode } from "react";
import { Eyebrow, Pic, SectionNumber } from "./parts";

export type Fig = { value: string; label: string };

type Props = {
  id?: string;
  plate?: { num: string; title: string };
  /** Where the copy sits. Left unless said otherwise. */
  align?: "center" | "right";
  image: { src: string; alt: string; mobilePos?: string };
  eyebrow?: string;
  /** Heading split on the <br/>: [first line, emphasised second line]. */
  heading: [string, string];
  lede: string;
  figs?: Fig[];
  /** Collection label shown above the stat block. */
  figsEyebrow?: string;
  /** Stat block sits beside `.inner` (proposition) rather than inside it. */
  figsOutside?: boolean;
  /** Drawn over the photo, under the shade. */
  backdrop?: ReactNode;
  children?: ReactNode;
};

function Figs({ figs, eyebrow }: { figs: Fig[]; eyebrow?: string }) {
  return (
    <div className="figs">
      {eyebrow ? (
        <div className="figs-eyebrow">
          <p className="eyebrow">{eyebrow}</p>
        </div>
      ) : null}
      {figs.map((f) => (
        <div className="fig" key={f.label}>
          <strong>{f.value}</strong>
          <span>{f.label}</span>
        </div>
      ))}
    </div>
  );
}

/** A full-bleed cinematic chapter: photo, shade, copy and optional stat block. */
export function CineSection({
  id,
  plate,
  align,
  image,
  eyebrow,
  heading,
  lede,
  figs,
  figsEyebrow,
  figsOutside,
  backdrop,
  children,
}: Props) {
  return (
    <section
      className={`cine${align === "center" ? " centered" : align === "right" ? " right" : ""} chapter reveal`}
      id={id}
    >
      {plate ? <SectionNumber num={plate.num} title={plate.title} /> : null}
      <Pic src={image.src} alt={image.alt} mobilePos={image.mobilePos} />
      {backdrop}
      <div className="shade" />
      <div className="copy">
        <div className="inner">
          {eyebrow ? <Eyebrow>{eyebrow}</Eyebrow> : null}
          <h2>
            {heading[0]}
            <br />
            <em>{heading[1]}</em>
          </h2>
          <p className="lede">{lede}</p>
          {figs && !figsOutside ? <Figs figs={figs} eyebrow={figsEyebrow} /> : null}
          {children}
        </div>
        {figs && figsOutside ? <Figs figs={figs} eyebrow={figsEyebrow} /> : null}
      </div>
    </section>
  );
}
