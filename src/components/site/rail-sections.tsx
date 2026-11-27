"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { requestService } from "@/lib/enquiry-intent";
import { priceLabel, type PublicTestimonial, type PublicWork, type Service } from "@/lib/showcase";
import { section, toLines, type SectionValues } from "@/lib/site-content";
import { SERVICES } from "@/lib/studio/pipeline";
import { SectionNumber } from "./parts";

const category = (value: string) => SERVICES.find((s) => s.value === value)?.label ?? value;

/**
 * A chapter that fits one screen and runs sideways. The motion engine finds `data-rail` and
 * turns wheel, arrow keys and swipes into movement along it before changing chapter; without
 * the engine it is an ordinary horizontal scroller.
 */
function RailSection({
  id,
  num,
  plate,
  eyebrow,
  heading,
  children,
}: {
  id: string;
  num: string;
  plate: string;
  eyebrow: string;
  heading: [string, string];
  children: ReactNode;
}) {
  const rail = useRef<HTMLUListElement>(null);
  const [edges, setEdges] = useState({ start: true, end: true });

  useEffect(() => {
    const el = rail.current;
    if (!el) return;
    const measure = () =>
      setEdges({ start: el.scrollLeft <= 2, end: el.scrollLeft >= el.scrollWidth - el.clientWidth - 2 });
    measure();
    el.addEventListener("scroll", measure, { passive: true });
    const resize = new ResizeObserver(measure);
    resize.observe(el);
    return () => {
      el.removeEventListener("scroll", measure);
      resize.disconnect();
    };
  }, []);

  const move = (direction: 1 | -1) => {
    const el = rail.current;
    const card = el?.querySelector("li");
    if (el && card) el.scrollBy({ left: direction * (card.offsetWidth + 20), behavior: "smooth" });
  };

  return (
    <section className="rail-chapter chapter chapter-ink" id={id}>
      <div className="rail-head">
        <SectionNumber num={num} title={plate} />
        <div className="rail-title">
          {eyebrow ? <p className="eyebrow">{eyebrow}</p> : null}
          <h2>
            {heading[0]} <em>{heading[1]}</em>
          </h2>
        </div>
        {edges.start && edges.end ? null : (
          <div className="rail-arrows">
            <button type="button" aria-label={`Previous: ${plate}`} disabled={edges.start} onClick={() => move(-1)}>
              ←
            </button>
            <button type="button" aria-label={`Next: ${plate}`} disabled={edges.end} onClick={() => move(1)}>
              →
            </button>
          </div>
        )}
      </div>
      <ul className="rail" data-rail ref={rail} aria-label={plate}>
        {children}
      </ul>
    </section>
  );
}

/** The whole of a card that had to be shortened to fit. */
function More({ title, open, onClose, children }: { title: string; open: boolean; onClose: () => void; children: ReactNode }) {
  return (
    <Dialog open={open} onOpenChange={(next) => !next && onClose()}>
      <DialogContent className="rail-dialog">
        <DialogTitle>{title}</DialogTitle>
        <DialogDescription className="sr-only">Full details</DialogDescription>
        {children}
      </DialogContent>
    </Dialog>
  );
}

export function WorkSection({
  num,
  content,
  work,
  testimonials,
}: {
  num: string;
  content: SectionValues;
  work: PublicWork[];
  testimonials: PublicTestimonial[];
}) {
  const [piece, setPiece] = useState<PublicWork>();
  const [quote, setQuote] = useState<PublicTestimonial>();
  // With only quotes to show, the untouched "Selected work." would be wrong.
  const untouched = section("work").fields.every((f) => content[f.name] === f.default);
  const heading: [string, string] = !work.length && untouched ? ["In their", "words."] : [content.line1, content.line2];

  return (
    <>
      <RailSection
        id="work"
        num={num}
        plate="Our work"
        eyebrow={content.eyebrow}
        heading={heading}
      >
        {work.map((p) => (
          <li key={p.id} className="rail-card work">
            {p.image_url ? (
              // eslint-disable-next-line @next/next/no-img-element -- uploaded from the dashboard
              <img src={p.image_url} alt="" loading="lazy" draggable={false} />
            ) : null}
            <p className="rail-kicker">
              {category(p.category)}
              {p.client_credit ? ` · ${p.client_credit}` : ""}
            </p>
            <h3>{p.title}</h3>
            {p.summary ? <p className="rail-clamp two">{p.summary}</p> : null}
            <div className="rail-actions">
              {p.video_url ? (
                <a href={p.video_url} target="_blank" rel="noopener noreferrer">
                  Watch or listen<span className="sr-only">: {p.title} (opens in a new tab)</span>
                </a>
              ) : null}
              {p.summary && p.summary.length > 90 ? (
                <button type="button" onClick={() => setPiece(p)}>
                  Read more<span className="sr-only"> about {p.title}</span>
                </button>
              ) : null}
            </div>
          </li>
        ))}
        {testimonials.map((t) => (
          <li key={t.id} className="rail-card quote">
            <blockquote className="rail-clamp quote-text">{t.quote}</blockquote>
            <p className="rail-by">
              <strong>{t.author}</strong>
              {t.role ? <span>{t.role}</span> : null}
            </p>
            {t.quote.length > 200 ? (
              <div className="rail-actions">
                <button type="button" onClick={() => setQuote(t)}>
                  Read more<span className="sr-only"> from {t.author}</span>
                </button>
              </div>
            ) : null}
          </li>
        ))}
      </RailSection>
      <More title={piece?.title ?? ""} open={Boolean(piece)} onClose={() => setPiece(undefined)}>
        <p>{piece?.summary}</p>
      </More>
      <More title={quote?.author ?? ""} open={Boolean(quote)} onClose={() => setQuote(undefined)}>
        <blockquote>{quote?.quote}</blockquote>
      </More>
    </>
  );
}

export function ServicesSection({ num, content, services }: { num: string; content: SectionValues; services: Service[] }) {
  const [chosen, setChosen] = useState<Service>();

  function enquireFromDialog(name: string) {
    requestService(name);
    setChosen(undefined);
    // Once the dialog has released the page, use the link the motion engine glides with.
    setTimeout(() => document.querySelector<HTMLAnchorElement>('.desktop-nav a[href="#contact"]')?.click(), 200);
  }

  return (
    <>
      <RailSection id="services" num={num} plate="Services" eyebrow={content.eyebrow} heading={[content.line1, content.line2]}>
        {services.map((s) => {
          const addons = s.addons ? toLines(s.addons) : [];
          const long = (s.description?.length ?? 0) > 110 || addons.length > 2;
          return (
            <li key={s.id} className={s.featured ? "rail-card service featured" : "rail-card service"}>
              <p className="rail-kicker">{category(s.category)}</p>
              <h3>{s.name}</h3>
              <p className="rail-price">{priceLabel(s)}</p>
              {s.description ? <p className="rail-clamp three">{s.description}</p> : null}
              {addons.length ? (
                <p className="rail-addons">
                  {addons.slice(0, 2).map((line) => (
                    <span key={line}>+ {line}</span>
                  ))}
                  {addons.length > 2 ? <span>and {addons.length - 2} more</span> : null}
                </p>
              ) : null}
              {s.delivery_time ? <p className="rail-note">Typical delivery: {s.delivery_time}</p> : null}
              <div className="rail-actions">
                {/* A real anchor, so the motion engine's chapter glide picks it up. */}
                <a href="#contact" onClick={() => requestService(s.name)}>
                  Enquire<span className="sr-only"> about {s.name}</span>
                </a>
                {long ? (
                  <button type="button" onClick={() => setChosen(s)}>
                    Details<span className="sr-only"> of {s.name}</span>
                  </button>
                ) : null}
              </div>
            </li>
          );
        })}
      </RailSection>
      <More title={chosen?.name ?? ""} open={Boolean(chosen)} onClose={() => setChosen(undefined)}>
        {chosen ? (
          <>
            <p className="rail-price">{priceLabel(chosen)}</p>
            {chosen.description ? <p>{chosen.description}</p> : null}
            {chosen.addons ? (
              <ul>
                {toLines(chosen.addons).map((line) => (
                  <li key={line}>{line}</li>
                ))}
              </ul>
            ) : null}
            {chosen.delivery_time ? <p>Typical delivery: {chosen.delivery_time}</p> : null}
            <button type="button" className="rail-enquire" onClick={() => enquireFromDialog(chosen.name)}>
              Enquire about this
            </button>
          </>
        ) : null}
      </More>
    </>
  );
}
