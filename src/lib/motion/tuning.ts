/** Touch release: how far a flick coasts, and the velocity that forces the next chapter. */
export const TOUCH = {
  coast: 0.25,
  throwVelocity: 250,
} as const;

/** Global reveal feel (scroll-tied catch-up, symmetric band). */
export const REV = {
  scrub: 2.5,
  start: "top 50%",
  end: "top -50%",
  hold: 0,
} as const;

/** Chapter glide + scrollbar settle knobs. */
export const NAV = {
  dur: 1.3,
  ease: "sine.out",
  settleEase: "power3.out",
  settleV0: 4,
  settleCoast: 0.4,
  settleDur: 0.7,
} as const;
