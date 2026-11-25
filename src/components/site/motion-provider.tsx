"use client";

import { useEffect } from "react";
import { createEngine } from "@/lib/motion/engine";

/**
 * Boots the GSAP editorial engine after hydration and tears it down on unmount.
 * Honours prefers-reduced-motion: no smooth scroll, snapping or reveals — the page simply
 * scrolls natively and the curtain is skipped.
 */
export function MotionProvider() {
  useEffect(() => {
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    // Same-page reveal fallback (and reduced-motion path): fade chapters in on approach.
    const io = new IntersectionObserver(
      (entries) =>
        entries.forEach((e) => {
          if (e.isIntersecting) {
            e.target.classList.add("visible");
            io.unobserve(e.target);
          }
        }),
      { threshold: 0.12 },
    );
    document.querySelectorAll(".reveal").forEach((el) => io.observe(el));

    // Don't leave a visitor behind the curtain if the engine never starts.
        let destroy: (() => void) | undefined;

    const onScrollHeader = () =>
      document.querySelector("[data-header]")?.classList.toggle("scrolled", window.scrollY > 24);

    if (reduced) {
      document.body.classList.add("pl-done");
      window.addEventListener("scroll", onScrollHeader, { passive: true });
    } else {
      destroy = createEngine();
    }
    const failsafe = setTimeout(() => {
      if (!document.documentElement.classList.contains("gsap-on")) {
        document.body.classList.remove("pl-active");
        document.body.classList.add("pl-done");
      }
    }, 400);

    return () => {
      clearTimeout(failsafe);
      io.disconnect();
      window.removeEventListener("scroll", onScrollHeader);
      destroy?.();
    };
  }, []);

  return null;
}
