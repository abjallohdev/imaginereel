"use client";

import { useEffect, useRef, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { gsap } from "@/lib/motion/gsap";
import { enquirySchema, upsellSchema, type EnquiryValues } from "@/lib/schemas";
import { submitLead } from "@/lib/lead";
import { FALLBACK_ERROR } from "@/lib/content";
import { eventTitle, shortDate, type SiteEvent } from "@/lib/events";
import { StudioInput } from "./fields";
import { UnderlineField } from "./underline-field";
import { useCalendly } from "@/components/site/calendly";

type Mode = "updates" | "callback";

const copyFor = (event: SiteEvent | null) => ({
  updates: {
    eyebrow: event ? `${eventTitle(event)} · ${shortDate(event.startsAt)}` : "Studio updates",
    intro: event
      ? `${event.entry ? `${event.entry} at` : "At"} ${event.venue}. Leave your details for event updates.`
      : "Leave your details and we’ll keep you posted about what’s coming next.",
    send: "Keep me posted",
    toggle: "Request a call back",
  },
  callback: {
    eyebrow: "Request a call back",
    intro: "Leave your number and we’ll phone you back.",
    send: "Request a call back",
    toggle: "← Just email me updates",
  },
});

/** Blur-dissolve a text swap, the card's one transition grammar. */
function swapText(el: HTMLElement | null, set: (t: string) => void, next: string) {
  if (!el) return set(next);
  return gsap
    .timeline()
    .to(el, { opacity: 0, y: -8, filter: "blur(4px)", duration: 0.28, ease: "power2.in" })
    .add(() => set(next))
    .to(el, { opacity: 1, y: 0, filter: "blur(0px)", duration: 0.4, ease: "power2.out" });
}

export function EnquiryCard({ event, email }: { event: SiteEvent | null; email: string }) {
  const COPY = copyFor(event);
  const { open: openCalendly } = useCalendly();
  const cardRef = useRef<HTMLElement>(null);
  const formWrapRef = useRef<HTMLDivElement>(null);
  const successRef = useRef<HTMLDivElement>(null);
  const phoneWrapRef = useRef<HTMLDivElement>(null);
  const eyebrowRef = useRef<HTMLSpanElement>(null);
  const introRef = useRef<HTMLParagraphElement>(null);
  const sendLabelRef = useRef<HTMLSpanElement>(null);
  const modeLabelRef = useRef<HTMLSpanElement>(null);

  const [mode, setMode] = useState<Mode>("updates");
  const [text, setText] = useState<Record<keyof (typeof COPY)["updates"], string>>({ ...COPY.updates });
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<{ first: string; email: string; mode: Mode } | null>(null);

  const form = useForm<EnquiryValues>({
    resolver: zodResolver(enquirySchema),
    defaultValues: { name: "", email: "", phone: "", website: "", mode: "updates" },
  });
  const {
    register,
    handleSubmit,
    getValues,
    formState: { errors },
  } = form;

  // Upsell (post-success call-back offer) has its own tiny form.
  const upsell = useForm<{ phone: string }>({
    resolver: zodResolver(upsellSchema),
    defaultValues: { phone: "" },
  });
  const [upsellDone, setUpsellDone] = useState(false);
  const [upsellError, setUpsellError] = useState<string | null>(null);
  const [upsellBusy, setUpsellBusy] = useState(false);

  /* ---- the callback morph: one card, two depths of ask; only the delta moves ---- */
  function toggleMode() {
    const toCall = mode === "updates";
    const next: Mode = toCall ? "callback" : "updates";
    setMode(next);
    form.setValue("mode", next);
    setError(null);
    form.clearErrors();

    const wrap = phoneWrapRef.current;
    const inner = wrap?.firstElementChild as HTMLElement | undefined;
    if (wrap && inner) {
      if (toCall) {
        gsap
          .timeline()
          .to(wrap, { height: inner.offsetHeight + 26, duration: 0.6, ease: "power3.out" }, 0)
          .fromTo(
            inner,
            { y: 40, opacity: 0, filter: "blur(6px)" },
            { y: 0, opacity: 1, filter: "blur(0px)", duration: 0.7, ease: "power3.out" },
            0.12,
          );
      } else {
        gsap
          .timeline()
          .to(inner, { y: 30, opacity: 0, filter: "blur(6px)", duration: 0.35, ease: "power2.in" }, 0)
          .to(wrap, { height: 0, duration: 0.5, ease: "power3.inOut" }, 0.1);
      }
    }
    const c = COPY[next];
    swapText(eyebrowRef.current, (t) => setText((p) => ({ ...p, eyebrow: t })), c.eyebrow);
    swapText(introRef.current, (t) => setText((p) => ({ ...p, intro: t })), c.intro);
    swapText(sendLabelRef.current, (t) => setText((p) => ({ ...p, send: t })), c.send);
    swapText(modeLabelRef.current, (t) => setText((p) => ({ ...p, toggle: t })), c.toggle);
  }

  async function submitMain(values: EnquiryValues) {
    setSubmitting(true);
    setError(null);
    try {
      await submitLead({
        name: values.name,
        email: values.email,
        phone: values.phone ?? "",
        website: values.website ?? "",
        intent: values.mode,
        // Which event the sign-up was for, shown in the dashboard.
        enquiry: event ? eventTitle(event).slice(0, 80) : undefined,
      });
      const card = cardRef.current;
      if (card) card.style.minHeight = `${card.offsetHeight}px`; // the card never resizes on the swap
      setSuccess({
        first: values.name.trim().split(/\s+/)[0] ?? "",
        email: values.email.trim(),
        mode: values.mode,
      });
    } catch {
      setError(FALLBACK_ERROR("details", email));
    } finally {
      setSubmitting(false);
    }
  }

  /* ---- the thank-you performance ---- */
  useEffect(() => {
    if (!success) return;
    const card = cardRef.current;
    const fm = formWrapRef.current;
    const sc = successRef.current;
    if (!card || !fm || !sc) return;
    const callback = success.mode === "callback";
    const q = <T extends Element = HTMLElement>(s: string) => sc.querySelector<T>(s)!;

    const ctx = gsap.context(() => {
      gsap.set(sc.querySelectorAll(".line"), { display: callback ? "none" : "" });
      gsap.set(q(".fmc-view"), { display: callback ? "none" : "" });
      gsap.set([q(".fmc-upsell-intro"), q(".fmc-upsell-form")], { display: callback ? "none" : "" });
      gsap.set(q(".fmc-upsell-done"), { display: callback ? "block" : "none" });

      const tl = gsap
        .timeline()
        .to(fm.children, { opacity: 0, y: -18, filter: "blur(6px)", duration: 0.45, ease: "power2.in", stagger: 0.05 })
        .set(fm, { display: "none" })
        .set(sc, { display: "block" })
        .from(q(".fmc-line"), { scaleX: 0, transformOrigin: "0 50%", duration: 1, ease: "power3.out" })
        .from(q(".fmc-eyebrow .m span"), { yPercent: 130, duration: 0.9, ease: "power3.out" }, "-=.7");
      if (!callback) {
        tl.from(
          sc.querySelectorAll(".line span"),
          { x: (i: number) => (i % 2 ? 90 : -90), opacity: 0, duration: 1.3, ease: "expo.out", stagger: 0.08 },
          "-=.55",
        )
          .from(sc.querySelectorAll(".line span"), { filter: "blur(16px)", duration: 1.5, ease: "power1.out", stagger: 0.08 }, "<")
          .from(q(".fmc-view"), { opacity: 0, y: 16, duration: 0.6, ease: "power2.out" }, "-=.7");
      }
      tl.from(q(".fmc-upsell"), { opacity: 0, y: 18, duration: 0.7, ease: "power2.out" }, callback ? "-=.5" : "-=.4");
    }, card);
    return () => ctx.revert();
  }, [success]);

  async function submitUpsell({ phone }: { phone: string }) {
    setUpsellBusy(true);
    setUpsellError(null);
    try {
      const v = getValues();
      await submitLead({ name: v.name.trim(), email: v.email.trim(), phone, intent: "callback" });
      const card = cardRef.current;
      const up = successRef.current?.querySelector<HTMLElement>(".fmc-upsell");
      if (card) card.style.minHeight = `${card.offsetHeight}px`;
      if (up) up.style.minHeight = `${up.offsetHeight}px`;
      setUpsellDone(true);
    } catch {
      setUpsellError(FALLBACK_ERROR("details", email));
    } finally {
      setUpsellBusy(false);
    }
  }

  useEffect(() => {
    if (!upsellDone) return;
    const sc = successRef.current;
    if (!sc) return;
    const targets = ".fmc-upsell-intro, .fmc-upsell-form, .fmc-success .line";
    const ctx = gsap.context(() => {
      gsap
        .timeline()
        .to(targets, { opacity: 0, y: -14, filter: "blur(5px)", duration: 0.4, ease: "power2.in", stagger: 0.03 })
        .set(targets, { display: "none" })
        .set(".fmc-upsell-done", { display: "block" })
        .from(".fmc-upsell-done", { opacity: 0, y: 16, filter: "blur(6px)", duration: 0.8, ease: "power2.out" }, "+=.15");
    }, sc);
    return () => ctx.revert();
  }, [upsellDone]);

  const nameReg = register("name");
  const emailReg = register("email");
  const phoneReg = register("phone");
  const upPhoneReg = upsell.register("phone");

  return (
    <aside ref={cardRef} className="hero-form-card" data-hero-card>
      <div ref={formWrapRef} className="fmc-form">
        <p className="fmc-eyebrow">
          <span className="m">
            <span ref={eyebrowRef}>{text.eyebrow}</span>
          </span>
          <i className="fmc-line" />
        </p>
        <p ref={introRef} className="fmc-intro">
          {text.intro}
        </p>
        <form onSubmit={(e) => void handleSubmit(submitMain)(e)} noValidate>
          <label style={{ position: "absolute", left: -9999 }} aria-hidden="true">
            Website
            <input tabIndex={-1} autoComplete="off" {...register("website")} />
          </label>
          <UnderlineField prefix="fmc" id="fmc-name" label="Name" caret error={errors.name?.message}>
            <StudioInput id="fmc-name" autoComplete="name" placeholder=" " {...nameReg} />
          </UnderlineField>
          <UnderlineField prefix="fmc" id="fmc-email" label="Email" error={errors.email?.message}>
            <StudioInput id="fmc-email" type="email" autoComplete="email" {...emailReg} />
          </UnderlineField>
          <div className="fmc-phone-wrap" ref={phoneWrapRef}>
            <UnderlineField prefix="fmc" id="fmc-phone" label="Phone" error={errors.phone?.message}>
              <StudioInput id="fmc-phone" type="tel" autoComplete="tel" {...phoneReg} />
            </UnderlineField>
          </div>
          <button type="submit" className="fmc-btn primary" disabled={submitting}>
            <span ref={sendLabelRef}>{text.send}</span>
          </button>
          {error ? <p className="lead-error">{error}</p> : null}
        </form>
        <a
          className="fmc-btn ghost"
          href="#"
          onClick={(e) => {
            e.preventDefault();
            const v = getValues();
            openCalendly({ name: v.name?.trim(), email: v.email?.trim() });
          }}
        >
          Book a discovery call
        </a>
        <a
          className="fmc-btn ghost fmc-mode-btn"
          href="#"
          onClick={(e) => {
            e.preventDefault();
            toggleMode();
          }}
        >
          <span ref={modeLabelRef}>{text.toggle}</span>
        </a>
        <small className="fmc-trust">No spam, no obligation. Your details stay with the studio.</small>
      </div>

      <div ref={successRef} className="fmc-success">
        <p className="fmc-eyebrow">
          <span className="m">
            <span>{success?.first ? `Thank you, ${success.first}` : "Thank you"}</span>
          </span>
          <i className="fmc-line" />
        </p>
        <div className="line">
          <span>{event ? "Event updates" : "Studio updates"}</span>
        </div>
        <div className="line">
          <span>
            <em>will reach you at</em>
          </span>
        </div>
        <div className="line">
          <span className="fmc-to">{success?.email || "your inbox"}</span>
        </div>
        {event?.flyerUrl ? (
          <a className="fmc-btn primary fmc-view" href={event.flyerUrl} target="_blank" rel="noopener">
            View the flyer
          </a>
        ) : (
          <span className="fmc-view" />
        )}
        <div className="fmc-upsell">
          <p className="fmc-upsell-intro">
            If you would like further information, enter your number below and we will be happy to give
            you a call back.
          </p>
          <form className="fmc-upsell-form" onSubmit={(e) => void upsell.handleSubmit(submitUpsell)(e)} noValidate>
            <UnderlineField
              prefix="fmc"
              id="fmc-upsell-phone"
              label="Phone"
              caret
              error={upsell.formState.errors.phone?.message}
            >
              <StudioInput id="fmc-upsell-phone" type="tel" placeholder=" " {...upPhoneReg} />
            </UnderlineField>
            <button type="submit" className="fmc-btn ghost" disabled={upsellBusy}>
              Request a call back
            </button>
            {upsellError ? <p className="lead-error">{upsellError}</p> : null}
          </form>
          <p className="fmc-upsell-done" style={{ display: "none" }}>
            We <em>will call you soon.</em>
          </p>
        </div>
      </div>
    </aside>
  );
}
