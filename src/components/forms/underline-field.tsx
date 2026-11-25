"use client";

import type { ReactNode } from "react";
import { gsap } from "@/lib/motion/gsap";
import { FieldError } from "./fields";

type Props = {
  /** "fmc" = the ink enquiry card; "cf" = the contact chapter. */
  prefix: "fmc" | "cf";
  id: string;
  label: string;
  error?: string;
  /** Blinking caret on an empty field (enquiry card only). */
  caret?: boolean;
  children: ReactNode;
};

/**
 * Editorial underline field: the bright line redraws from the left on focus and retreats
 * to the right on blur. Focus/blur are delegated so any shadcn control inside can be used.
 */
export function UnderlineField({ prefix, id, label, error, caret, children }: Props) {
  const lineClass = prefix === "fmc" ? "fmc-focusline" : "cf-line";
  const wrapClass = prefix === "fmc" ? "fmc-field" : `cf-field${error ? " invalid" : ""}`;

  const line = (el: HTMLElement) => el.querySelector<HTMLElement>(`.${lineClass}`);

  return (
    <div
      className={wrapClass}
      onFocusCapture={(e) => {
        const l = line(e.currentTarget);
        if (l) gsap.to(l, { scaleX: 1, duration: prefix === "fmc" ? 0.55 : 0.5, ease: "power3.out" });
      }}
      onBlurCapture={(e) => {
        const l = line(e.currentTarget);
        if (!l) return;
        gsap.to(l, {
          scaleX: 0,
          transformOrigin: "100% 50%",
          duration: 0.4,
          ease: "power2.in",
          onComplete: () => {
            gsap.set(l, { transformOrigin: "0 50%" });
          },
        });
      }}
    >
      <label htmlFor={id}>
        <span>{label}</span>
      </label>
      {children}
      <i className={lineClass} />
      {caret ? <i className="fmc-caret" /> : null}
      <FieldError message={error} />
    </div>
  );
}
