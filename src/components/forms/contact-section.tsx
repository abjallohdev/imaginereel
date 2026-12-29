"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { gsap } from "@/lib/motion/gsap";
import { CONTACT_STEP_FIELDS, contactSchema, type ContactValues } from "@/lib/schemas";
import { submitLead } from "@/lib/lead";
import { ENQUIRY_TYPE_EVENT, SERVICE_EVENT, type EnquiryType } from "@/lib/enquiry-intent";
import { ENQUIRY_TYPES, FALLBACK_ERROR, PREFERRED_CONTACT, SITE } from "@/lib/content";
import { SECTIONS, telHref, type SectionValues } from "@/lib/site-content";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Pic } from "@/components/site/parts";
import { SocialLinks } from "@/components/site/social-links";
import { Spotlight } from "@/components/site/spotlight";
import { StudioInput, StudioTextarea } from "./fields";
import { UnderlineField } from "./underline-field";

const STEP_LABELS = ["You", "Reach you", "Project", "Plan"] as const;

/** Which topic a listed service belongs under. */
const TOPIC: Record<string, EnquiryType> = {
  film: "Film & video",
  audio: "Audio & podcasts",
  photography: "Photo & content",
  space_hire: "Space hire",
  other: "Something else",
};
const NO_SERVICE = "Not sure yet";

export function ContactSection({
  content,
  services,
  social,
}: {
  social: SectionValues;
  content: SectionValues;
  services: { name: string; category: string }[];
}) {
  const secRef = useRef<HTMLElement>(null);
  const formRef = useRef<HTMLFormElement>(null);
  const successRef = useRef<HTMLDivElement>(null);
  const [step, setStep] = useState(0);
  const [done, setDone] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const form = useForm<ContactValues>({
    resolver: zodResolver(contactSchema),
    mode: "onTouched",
    defaultValues: {
      name: "",
      email: "",
      phone: "",
      message: "",
      service: "",
      budget: "",
      preferredDate: "",
      website: "",
    },
  });
  const {
    register,
    control,
    trigger,
    setFocus,
    setValue,
    handleSubmit,
    formState: { errors },
  } = form;

  useEffect(() => {
    const onType = (e: Event) =>
      setValue("enquiry", (e as CustomEvent<EnquiryType>).detail, { shouldValidate: false });
    window.addEventListener(ENQUIRY_TYPE_EVENT, onType);
    return () => window.removeEventListener(ENQUIRY_TYPE_EVENT, onType);
  }, [setValue]);

  // "Enquire" on a service fills in what is already known.
  useEffect(() => {
    const onService = (e: Event) => {
      const match = services.find((s) => s.name === (e as CustomEvent<string>).detail);
      if (!match) return;
      setValue("service", match.name);
      setValue("enquiry", TOPIC[match.category] ?? "Something else");
    };
    window.addEventListener(SERVICE_EVENT, onService);
    return () => window.removeEventListener(SERVICE_EVENT, onService);
  }, [services, setValue]);

  async function go(delta: 1 | -1) {
    if (delta > 0) {
      const fields = CONTACT_STEP_FIELDS[step] as unknown as (keyof ContactValues)[];
      const ok = await trigger(fields, { shouldFocus: true });
      if (!ok) return;
    }
    setStep((s) => Math.max(0, Math.min(s + delta, STEP_LABELS.length - 1)));
  }

  const onSubmit = handleSubmit(
    async (v) => {
      setSubmitting(true);
      setError(null);
      try {
        await submitLead({
          name: v.name,
          email: v.email,
          phone: v.phone,
          preferred: v.preferred,
          enquiry: v.enquiry,
          message: v.message,
          service: v.service && v.service !== NO_SERVICE ? v.service : undefined,
          budget: v.budget || undefined,
          preferred_date: v.preferredDate || undefined,
          website: v.website ?? "",
          intent: "contact",
        });
        setDone(v.name.trim().split(/\s+/)[0] ?? "");
      } catch {
        setError(FALLBACK_ERROR("enquiry", content.email));
      } finally {
        setSubmitting(false);
      }
    },
    (errs) => {
      // Jump back to whichever step holds the first problem.
      const first = Object.keys(errs)[0] as keyof ContactValues | undefined;
      if (!first) return;
      const idx = CONTACT_STEP_FIELDS.findIndex((fs) => fs.includes(first));
      if (idx >= 0) {
        setStep(idx);
        requestAnimationFrame(() => setFocus(first));
      }
    },
  );

  // The thank-you REPLACES the heading block, so eyebrow + h2 leave with the form.
  useEffect(() => {
    if (done === null) return;
    const sec = secRef.current;
    const sc = successRef.current;
    if (!sec || !sc) return;
    const leaving = [
      formRef.current,
      sec.querySelector(".cf-progress"),
      sec.querySelector(".contact-inner .eyebrow"),
      sec.querySelector(".contact-inner h2"),
    ].filter(Boolean) as Element[];
    const ctx = gsap.context(() => {
      gsap
        .timeline()
        .to(leaving, { opacity: 0, y: -16, filter: "blur(6px)", duration: 0.45, ease: "power2.in" })
        .set(leaving, { display: "none" })
        .add(() => {
          sc.hidden = false;
        })
        .from(sc, { opacity: 0, y: 18, filter: "blur(8px)", duration: 0.8, ease: "power2.out" });
    }, sec);
    return () => ctx.revert();
  }, [done]);

  return (
    <section
      ref={secRef}
      className="final-cta chapter chapter-cinema contact-chapter"
      id="contact"
      aria-label="Contact the team"
    >
      <Pic src={content.image} alt={content.alt} mobilePos={`${content.focus} center`} />
      {/* A photo uploaded in the dashboard is shown instead of the drawn light. */}
      {content.image === SECTIONS.contact.fields.find((f) => f.name === "image")?.default ? <Spotlight /> : null}
      <div className="final-shade" />
      <div className="cf-scrim" />
      <div className="scanlines" />
      <div className="contact-inner">
        <p className="eyebrow light">Speak with the team</p>
        <h2>
          {content.line1}
          <br />
          <em>{content.line2}</em>
        </h2>
        <ol className="cf-progress" aria-hidden="true">
          {STEP_LABELS.map((label, i) => (
            <li
              key={label}
              className={`cf-dot${i === step ? " active" : ""}${i < step ? " completed" : ""}`}
            >
              <span>{label}</span>
            </li>
          ))}
        </ol>

        <form
          ref={formRef}
          className="cf-form"
          noValidate
          onSubmit={(e) => {
            // Enter in an earlier step means "continue", not "send".
            if (step < STEP_LABELS.length - 1) {
              e.preventDefault();
              void go(1);
              return;
            }
            void onSubmit(e);
          }}
        >
          <label className="cf-hp" aria-hidden="true">
            Website
            <input tabIndex={-1} autoComplete="off" {...register("website")} />
          </label>

          <div className={`cf-step${step === 0 ? " active" : ""}`}>
            <UnderlineField prefix="cf" id="cf-name" label="Full name" error={errors.name?.message}>
              <StudioInput id="cf-name" autoComplete="name" placeholder=" " {...register("name")} />
            </UnderlineField>
            <UnderlineField prefix="cf" id="cf-email" label="Email" error={errors.email?.message}>
              <StudioInput id="cf-email" type="email" autoComplete="email" placeholder=" " {...register("email")} />
            </UnderlineField>
            <div className="cf-nav">
              <span className="cf-spacer" />
              <button type="button" className="cf-btn primary cf-next" onClick={() => go(1)}>
                Continue
              </button>
            </div>
          </div>

          <div className={`cf-step${step === 1 ? " active" : ""}`}>
            <UnderlineField prefix="cf" id="cf-phone" label="Phone" error={errors.phone?.message}>
              <StudioInput id="cf-phone" type="tel" autoComplete="tel" placeholder=" " {...register("phone")} />
            </UnderlineField>
            <UnderlineField prefix="cf" id="cf-preferred" label="Preferred contact" error={errors.preferred?.message}>
              <Controller
                control={control}
                name="preferred"
                render={({ field }) => (
                  <Select value={field.value ?? ""} onValueChange={field.onChange}>
                    <SelectTrigger id="cf-preferred" onBlur={field.onBlur} aria-invalid={!!errors.preferred}>
                      <SelectValue placeholder="Choose one" />
                    </SelectTrigger>
                    <SelectContent className="studio-select">
                      {PREFERRED_CONTACT.map((o) => (
                        <SelectItem key={o} value={o}>
                          {o}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              />
            </UnderlineField>
            <div className="cf-nav">
              <button type="button" className="cf-btn ghost cf-prev" onClick={() => go(-1)}>
                Back
              </button>
              <button type="button" className="cf-btn primary cf-next" onClick={() => go(1)}>
                Continue
              </button>
            </div>
          </div>

          <div className={`cf-step${step === 2 ? " active" : ""}`}>
            <UnderlineField prefix="cf" id="cf-enquiry" label="Topic" error={errors.enquiry?.message}>
              <Controller
                control={control}
                name="enquiry"
                render={({ field }) => (
                  <Select value={field.value ?? ""} onValueChange={field.onChange}>
                    <SelectTrigger id="cf-enquiry" onBlur={field.onBlur} aria-invalid={!!errors.enquiry}>
                      <SelectValue placeholder="Choose a topic" />
                    </SelectTrigger>
                    <SelectContent className="studio-select">
                      {ENQUIRY_TYPES.map((o) => (
                        <SelectItem key={o} value={o}>
                          {o}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              />
            </UnderlineField>
            <UnderlineField prefix="cf" id="cf-message" label="Message" error={errors.message?.message}>
              <StudioTextarea id="cf-message" rows={2} placeholder=" " {...register("message")} />
            </UnderlineField>
            <div className="cf-nav">
              <button type="button" className="cf-btn ghost cf-prev" onClick={() => go(-1)}>
                Back
              </button>
              <button type="button" className="cf-btn primary cf-next" onClick={() => go(1)}>
                Continue
              </button>
            </div>
          </div>

          {/* Everything here is optional. */}
          <div className={`cf-step${step === 3 ? " active" : ""}`}>
            {services.length ? (
              <UnderlineField prefix="cf" id="cf-service" label="Service (optional)" error={errors.service?.message}>
                <Controller
                  control={control}
                  name="service"
                  render={({ field }) => (
                    <Select value={field.value ?? ""} onValueChange={field.onChange}>
                      <SelectTrigger id="cf-service" onBlur={field.onBlur}>
                        <SelectValue placeholder={NO_SERVICE} />
                      </SelectTrigger>
                      <SelectContent className="studio-select">
                        {[NO_SERVICE, ...services.map((s) => s.name)].map((o) => (
                          <SelectItem key={o} value={o}>
                            {o}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  )}
                />
              </UnderlineField>
            ) : null}
            <UnderlineField prefix="cf" id="cf-budget" label="Estimated budget (optional)" error={errors.budget?.message}>
              <StudioInput id="cf-budget" placeholder=" " {...register("budget")} />
            </UnderlineField>
            <UnderlineField prefix="cf" id="cf-date" label="Preferred date (optional)" error={errors.preferredDate?.message}>
              <StudioInput id="cf-date" type="date" placeholder=" " {...register("preferredDate")} />
            </UnderlineField>
            <div className="cf-nav">
              <button type="button" className="cf-btn ghost cf-prev" onClick={() => go(-1)}>
                Back
              </button>
              <button type="submit" className="cf-btn primary cf-submit" disabled={submitting}>
                Send enquiry
              </button>
            </div>
          </div>
          {error ? <p className="lead-error">{error}</p> : null}
        </form>

        <div ref={successRef} className="cf-success" hidden>
          <p className="cf-success-h">
            Thank you<span id="cf-success-name">{done ? `, ${done}` : ""}</span>.
          </p>
          <p className="cf-success-p">Your enquiry is with the team — we’ll be in touch shortly.</p>
        </div>

        <p className="cf-contacts">
          Prefer to talk now?
          <a href={telHref(content.phone)}>Call us &middot; {content.phone}</a>
        </p>
      </div>
      <footer>
        <a className="wordmark" href="#top">
          <Image src="/assets/wordmark.png" alt={SITE.name} width={1600} height={162} unoptimized />
        </a>
        <p>
          <span className="brand">{SITE.name}</span>
          <br />
          {content.location}
        </p>
        <p>
          <a href={`mailto:${content.email}`}>{content.email}</a>
          <br />© {SITE.year} <span className="brand">{SITE.shortName}</span>
        </p>
        <span className="foot-legal">
          <Link href="/gallery">Gallery</Link> &middot; <Link href="/about">About</Link> &middot; <Link href="/privacy-policy">Privacy</Link> &middot; <Link href="/disclaimer">Disclaimer</Link>
          <SocialLinks values={social} />
        </span>
      </footer>
    </section>
  );
}
