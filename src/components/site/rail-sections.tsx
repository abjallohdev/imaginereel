"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { requestService } from "@/lib/enquiry-intent";
import { money } from "@/lib/studio/money";
import { priceLabel, type PublicTestimonial, type PublicWork, type Service } from "@/lib/showcase";
import { section, toLines, type SectionValues } from "@/lib/site-content";
import { SERVICES } from "@/lib/studio/pipeline";
import { SectionNumber } from "./parts";

const category = (value: string) => SERVICES.find((s) => s.value === value)?.label ?? value;

/** The price split up, so the figure can be set large with its terms small around it. */
function priceParts({ pricing_model, base_price, currency }: Service) {
  if (pricing_model === "quote" || base_price === null) return { label: "Pricing", amount: "On request", unit: "" };
  const amount = money(Number(base_price), currency);
  if (pricing_model === "starting_from") return { label: "Starting from", amount, unit: "" };
  if (pricing_model === "hourly") return { label: "Rate", amount, unit: "/ hour" };
  if (pricing_model === "daily") return { label: "Rate", amount, unit: "/ day" };
  if (pricing_model === "package") return { label: "Package", amount, unit: "" };
  return { label: "Fixed price", amount, unit: "" };
}

/**
 * A chapter that fits one screen and runs sideways. The motion engine finds `data-rail` and
 * turns wheel, arrow keys and swipes into movement along it before changing chapter; without
 * the engine it is an ordinary horizontal scroller.
 */
function RailSection({
  id,
  tone,
  align = "left",
  num,
  plate,
  eyebrow,
  heading,
  children,
}: {
  id: string;
  tone: "dark" | "light";
  /** Side the heading sits on, in step with the photo sections around it. */
  align?: "left" | "right";
  num: string;
  plate: string;
  eyebrow: string;
  heading: [string, string];
  children: ReactNode;
}) {
  const rail = useRef<HTMLUListElement>(null);
  const [edges, setEdges] = useState({ start: true, end: true });
  // Where the visible stretch sits within the whole rail, for the progress line.
  const [view, setView] = useState({ from: 0, size: 1 });

  useEffect(() => {
    const el = rail.current;
    if (!el) return;
    const measure = () => {
      setEdges({ start: el.scrollLeft <= 2, end: el.scrollLeft >= el.scrollWidth - el.clientWidth - 2 });
      const width = el.scrollWidth || 1;
      setView({ from: el.scrollLeft / width, size: Math.min(1, el.clientWidth / width) });
    };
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
    <section className={`rail-chapter chapter ${tone === "dark" ? "chapter-ink rail-dark" : "rail-light"}${align === "right" ? " rail-right" : ""}`} id={id} data-light={tone === "light" ? "" : undefined}>
      <div className="rail-head">
        <SectionNumber num={num} title={plate} />
        <div className="rail-title">
          {eyebrow ? <p className="eyebrow">{eyebrow}</p> : null}
          <h2>
            {heading[0]} <em>{heading[1]}</em>
          </h2>
        </div>
      </div>
      <ul className="rail" data-rail ref={rail} aria-label={plate}>
        {children}
      </ul>
      {edges.start && edges.end ? null : (
        <div className="rail-foot">
          <span className="rail-progress" aria-hidden="true">
            <span style={{ left: `${view.from * 100}%`, width: `${view.size * 100}%` }} />
          </span>
          <div className="rail-arrows">
            <button type="button" aria-label={`Previous: ${plate}`} disabled={edges.start} onClick={() => move(-1)}>
              ←
            </button>
            <button type="button" aria-label={`Next: ${plate}`} disabled={edges.end} onClick={() => move(1)}>
              →
            </button>
          </div>
        </div>
      )}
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
        tone="dark"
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
            <span className="rail-tag">{category(p.category)}</span>
            <div className="rail-over">
              {p.client_credit ? <p className="rail-kicker">{p.client_credit}</p> : null}
              <h3>{p.title}</h3>
              {p.summary ? <p className="rail-clamp two">{p.summary}</p> : null}
              {p.video_url || (p.summary && p.summary.length > 90) ? (
                <div className="rail-actions">
                  {p.video_url ? (
                    <a className="solid" href={p.video_url} target="_blank" rel="noopener noreferrer">
                      <span aria-hidden="true">▶</span> Watch or listen
                      <span className="sr-only">: {p.title} (opens in a new tab)</span>
                    </a>
                  ) : null}
                  {p.summary && p.summary.length > 90 ? (
                    <button type="button" onClick={() => setPiece(p)}>
                      Read more<span className="sr-only"> about {p.title}</span>
                    </button>
                  ) : null}
                </div>
              ) : null}
            </div>
          </li>
        ))}
        {testimonials.map((t) => (
          <li key={t.id} className="rail-card quote">
            <span className="rail-mark" aria-hidden="true">
              “
            </span>
            <blockquote className="rail-clamp quote-text">{t.quote}</blockquote>
            <div className="rail-by">
              <span className="rail-avatar" aria-hidden="true">
                {t.author.trim().charAt(0).toUpperCase()}
              </span>
              <p>
                <strong>{t.author}</strong>
                {t.role ? <span>{t.role}</span> : null}
              </p>
            </div>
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
        {piece?.image_url ? (
          // eslint-disable-next-line @next/next/no-img-element -- uploaded from the dashboard
          <img src={piece.image_url} alt="" />
        ) : null}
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
      <RailSection
        id="services"
        tone="light"
        align="right"
        num={num}
        plate="Services"
        eyebrow={content.eyebrow}
        heading={[content.line1, content.line2]}
      >
        {services.map((s) => {
          const addons = s.addons ? toLines(s.addons) : [];
          const price = priceParts(s);
          const more = (s.description?.length ?? 0) > 110 || addons.length > 0;
          return (
            <li key={s.id} className={s.featured ? "rail-card service featured" : "rail-card service"}>
              <div className="rail-top">
                <p className="rail-kicker">{category(s.category)}</p>
                {s.featured ? <span className="rail-badge">Featured</span> : null}
              </div>
              <h3>{s.name}</h3>
              <div className="rail-body">
                {s.description ? <p className="rail-clamp three">{s.description}</p> : null}
                {addons.length ? (
                  <ul className="rail-addons" aria-label="Add-ons">
                    {addons.slice(0, addons.length > 3 ? 2 : 3).map((line) => (
                      <li key={line}>{line}</li>
                    ))}
                    {addons.length > 3 ? <li>{addons.length - 2} more</li> : null}
                  </ul>
                ) : null}
              </div>
              <div className="rail-pricing">
                <span className="rail-label">{price.label}</span>
                <p className="rail-price">
                  {price.amount}
                  {price.unit ? <small> {price.unit}</small> : null}
                </p>
                {s.delivery_time ? <span className="rail-note">Delivery in {s.delivery_time}</span> : null}
              </div>
              <div className="rail-actions">
                {/* A real anchor, so the motion engine's chapter glide picks it up. */}
                <a className="solid" href="#contact" onClick={() => requestService(s.name)}>
                  Enquire<span className="sr-only"> about {s.name}</span>
                  <span aria-hidden="true">→</span>
                </a>
                {more ? (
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
            <p className="rail-dialog-price">{priceLabel(chosen)}</p>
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
