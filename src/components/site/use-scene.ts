"use client";

import { useEffect, type RefObject } from "react";

/** A repeatable stand-in for chance: the same number for the same `n`. */
export const scatter = (n: number) => Math.abs(Math.sin(n * 91.7) * 43758.5453) % 1;

/** Where a point of the section's picture (0–1 across and down) has landed after cropping. */
export function spot(canvas: HTMLCanvasElement, fx: number, fy: number) {
  const width = canvas.clientWidth;
  const height = canvas.clientHeight;
  const img = canvas.parentElement?.querySelector<HTMLImageElement>(":scope > img");
  if (!img?.naturalWidth) return { x: width * fx, y: height * fy, drawn: width };
  const grow = Math.max(width / img.naturalWidth, height / img.naturalHeight);
  const [px = 0.5, py = 0.5] = getComputedStyle(img)
    .objectPosition.split(" ")
    .map((v) => (v.endsWith("%") ? parseFloat(v) / 100 : undefined));
  const drawn = img.naturalWidth * grow;
  return {
    x: (width - drawn) * px + drawn * fx,
    y: (height - img.naturalHeight * grow) * py + img.naturalHeight * grow * fy,
    drawn,
  };
}

/** Sizes a canvas to its box and calls `paint` for every frame while it is on screen. */
export function useScene(
  ref: RefObject<HTMLCanvasElement | null>,
  paint: (pen: CanvasRenderingContext2D, canvas: HTMLCanvasElement, seconds: number) => void,
) {
  useEffect(() => {
    const el = ref.current;
    const pen = el?.getContext("2d");
    if (!el || !pen) return;
    // People who have turned off motion get one still frame.
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let frame = 0;
    let visible = false;
    const draw = (now: number) => {
      const scale = Math.min(window.devicePixelRatio || 1, 1.5);
      const width = Math.round(el.clientWidth * scale);
      const height = Math.round(el.clientHeight * scale);
      if (el.width !== width || el.height !== height) {
        el.width = width;
        el.height = height;
      }
      pen.setTransform(scale, 0, 0, scale, 0, 0);
      pen.clearRect(0, 0, el.clientWidth, el.clientHeight);
      paint(pen, el, still ? 0 : now / 1000);
      if (visible && !still) frame = requestAnimationFrame(draw);
    };
    const seen = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      cancelAnimationFrame(frame);
      if (visible) frame = requestAnimationFrame(draw);
    });
    seen.observe(el);
    return () => {
      seen.disconnect();
      cancelAnimationFrame(frame);
    };
  }, [ref, paint]);
}
