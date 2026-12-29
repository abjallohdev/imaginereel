/**
 * Editorial motion engine (GSAP).
 *
 * ONE reveal system, ONE nav, one scroll model:
 *  • ScrollSmoother virtualises scroll into a continuous, smoothed position.
 *  • Every chapter is one viewport tall and rests top-aligned. A chapter's reveal is a single
 *    scroll-TIED timeline on a band symmetric about that rest point, so the rest position is
 *    the middle of the timeline's "hold". The OUT is the exact mirror of the IN, so scrolling up
 *    reproduces the entrance for free.
 *  • Chapter navigation (wheel / keys / links / scrollbar release / touch) glides between stops.
 *
 * Forms and menu are React/DOM-owned elsewhere; this module owns the scroll choreography.
 * Everything created here is registered on a gsap.context and torn down by the returned cleanup.
 */
import {
  gsap,
  registerGsap,
  ScrollSmoother,
  ScrollTrigger,
  SplitText,
} from "./gsap";
import { NAV, REV, TOUCH } from "./tuning";

type Ed = HTMLElement & {
  _edLines?: HTMLElement[] | null;
  _edSplit?: SplitText | null;
  _tkSrc?: string;
  _tk?: Array<{ s?: string; n?: number; d?: number; st?: number }>;
  _stop?: number;
};

type Move = {
  els: Element[];
  from: gsap.TweenVars;
  dur: number;
  ease?: string;
  at?: number;
  stagger?: number;
  outAt?: number;
};

type RevealOpts = {
  start?: string;
  end?: string;
  scrub?: number;
  noMirror?: boolean;
  tickAt?: number;
  tickDur?: number;
};

const MOBILE_Q = "(max-width:800px)";
const toArray = gsap.utils.toArray as <T extends Element = HTMLElement>(
  sel: string | Element | ArrayLike<Element>,
  scope?: Element | Document,
) => T[];

const SHOWN: Record<string, number | string> = {
  opacity: 1,
  x: 0,
  y: 0,
  xPercent: 0,
  yPercent: 0,
  scale: 1,
  scaleX: 1,
  scaleY: 1,
  rotation: 0,
  filter: "blur(0px)",
};

function shownOf(from: gsap.TweenVars) {
  const o: gsap.TweenVars = {};
  for (const k in from) {
    if (k === "transformOrigin") continue;
    o[k] = SHOWN[k] !== undefined ? SHOWN[k] : 0;
  }
  return o;
}

function reverseEase(e?: string) {
  if (!e) return "power2.out";
  if (e.includes(".inOut")) return e;
  if (e.includes(".out")) return e.replace(".out", ".in");
  if (e.includes(".in")) return e.replace(".in", ".out");
  return e;
}

export function createEngine(): () => void {
  registerGsap();

  const root = document.documentElement;
  const header = document.querySelector<HTMLElement>("[data-header]");
  const cleanups: Array<() => void> = [];
  let disposed = false;
  let navGlide: ((i: number, dur: number, ease: string) => void) | null = null;
  let edBuilt = false;
  let lastBuildW = 0;
  let resizeDeb: ReturnType<typeof setTimeout> | undefined;
  let heroReleased = false;
  const heroPlayers: gsap.core.Animation[] = [];
  const mms: gsap.MatchMedia[] = [];
  const matchMedia = () => {
    const m = gsap.matchMedia();
    mms.push(m);
    return m;
  };

  const on = (
    target: Window | Document | HTMLElement,
    type: string,
    fn: EventListenerOrEventListenerObject,
    opts?: AddEventListenerOptions | boolean,
  ) => {
    target.addEventListener(type, fn, opts);
    cleanups.push(() => target.removeEventListener(type, fn, opts));
  };

  /** While a dialog is up, wheel, keys and swipes belong to it, not to chapter navigation. */
  const modalOpen = () => !!document.querySelector('[role="dialog"], .mobile-menu.open');

  /* ---- Smooth scroll ---- */
  root.classList.add("gsap-on");
  ScrollTrigger.config({ ignoreMobileResize: true });
  const smoother = document.getElementById("smooth-wrapper")
    ? ScrollSmoother.create({
        wrapper: "#smooth-wrapper",
        content: "#smooth-content",
        smooth: 0.8,
        smoothTouch: 0.1,
        effects: false,
      })
    : null;

  // Focusing an input makes the browser scroll #smooth-wrapper; pin it so ScrollSmoother
  // stays the sole scroller.
  const sw = document.getElementById("smooth-wrapper");
  if (sw) {
    const pinWrap = () => {
      if (sw.scrollTop || sw.scrollLeft) {
        sw.scrollTop = 0;
        sw.scrollLeft = 0;
      }
    };
    on(sw, "scroll", pinWrap, { passive: true });
    on(document, "focusin", () => {
      let n = 0;
      const loop = () => {
        pinWrap();
        if (++n < 20) requestAnimationFrame(loop);
      };
      loop();
    });
  }

  const prevRestoration = history.scrollRestoration;
  if ("scrollRestoration" in history) history.scrollRestoration = "manual";
  cleanups.push(() => {
    if ("scrollRestoration" in history) history.scrollRestoration = prevRestoration;
  });

  /* ---- Deep links: a hash resolves to the chapter that contains its target ---- */
  function deepLinkChapter(): Ed | null {
    const h = location.hash && location.hash.length > 1 ? location.hash.slice(1) : "";
    const target = h ? document.getElementById(h) : null;
    if (!target) return null;
    const chapters = toArray<Ed>(".chapter");
    for (const ch of chapters) if (ch === target || ch.contains(target)) return ch;
    return null;
  }
  function toTop() {
    if (deepLinkChapter()) return;
    window.scrollTo(0, 0);
    header?.classList.remove("scrolled");
  }
  toTop();
  on(window, "pageshow", toTop);
  on(window, "beforeunload", toTop);

  const y = () => (smoother ? smoother.scrollTop() : window.scrollY);
  const setY = (v: number) => (smoother ? smoother.scrollTop(v) : window.scrollTo(0, v));

  function chapterStops(): number[] {
    const max = ScrollTrigger.maxScroll(window);
    const arr: number[] = [];
    toArray<Ed>(".chapter").forEach((ch) => {
      const top = Math.min(ch.offsetTop, max);
      if (arr.length && Math.abs(top - arr[arr.length - 1]) < 2) {
        ch._stop = arr.length - 1;
        return;
      }
      ch._stop = arr.length;
      arr.push(top);
    });
    return arr;
  }

  function deepLinkPlace() {
    const ch = deepLinkChapter();
    if (!ch) return;
    const top = chapterStops()[ch._stop ?? 0];
    setY(top);
    header?.classList.toggle("scrolled", top > 24);
  }
  function deepLinkSettle() {
    const ch = deepLinkChapter();
    if (!ch) return;
    const arr = chapterStops();
    const si = ch._stop ?? 0;
    const D = arr[si] - y();
    header?.classList.toggle("scrolled", arr[si] > 24);
    if (Math.abs(D) < 6) return;
    if (navGlide) navGlide(si, NAV.dur, NAV.ease);
    else setY(arr[si]);
  }
  deepLinkPlace();

  /* ---- Header scrolled state ---- */
  const onScroll = () => header?.classList.toggle("scrolled", window.scrollY > 24);
  on(window, "scroll", onScroll, { passive: true });

  /* ---- Hero entrance is parked until the preloader lifts ---- */
  const startHero = (t: gsap.core.Animation) => {
    if (deepLinkChapter()) t.progress(1);
    else t.play(0);
  };
  const releaseHero = () => {
    heroReleased = true;
    heroPlayers.forEach(startHero);
  };

  /* ---- SplitText lines (cached for revert on resize) ---- */
  function lines(el: Ed): HTMLElement[] {
    if (el._edLines) return el._edLines;
    try {
      el._edSplit = new SplitText(el, { type: "lines", linesClass: "ed-line" });
      el._edLines = el._edSplit.lines as HTMLElement[];
      return el._edLines;
    } catch {
      return [el];
    }
  }

  /* ===================== REVEAL PRIMITIVE ===================== */

  function reveal(chapter: Element, rawMoves: Move[], ticks: Ed[], opts: RevealOpts = {}) {
    let moves = (rawMoves || []).filter((m) => m.els && m.els.length);
    if (!moves.length && !ticks.length) return;

    // Mobile: strip animated blur (iOS Safari pops filter transitions mid-scroll).
    if (window.matchMedia(MOBILE_Q).matches) {
      moves = moves
        .map((m) => {
          if (!m.from || m.from.filter == null) return m;
          const f: gsap.TweenVars = {};
          for (const k in m.from) if (k !== "filter") f[k] = m.from[k];
          return { ...m, from: f };
        })
        .filter((m) => m.from && Object.keys(m.from).length);
      if (!moves.length && !ticks.length) return;
    }

    moves.forEach((m) => {
      if (m.from.transformOrigin) gsap.set(m.els, { transformOrigin: m.from.transformOrigin });
    });

    const tl = gsap.timeline({
      scrollTrigger: {
        trigger: chapter,
        start: opts.start || REV.start,
        end: opts.end || REV.end,
        scrub: opts.scrub || REV.scrub,
      },
    });

    let inEnd = 0;
    moves.forEach((m) => {
      const s = m.stagger || 0;
      const end = (m.at || 0) + m.dur + s * (m.els.length - 1);
      if (end > inEnd) inEnd = end;
    });
    const holdEnd = inEnd + REV.hold;
    const total = opts.noMirror ? inEnd : holdEnd + inEnd;

    moves.forEach((m) => {
      const shown = shownOf(m.from);
      const at = m.at || 0;
      const stag = m.stagger || 0;
      const inEase = m.ease || "power2.out";
      tl.fromTo(m.els, m.from, { ...shown, duration: m.dur, ease: inEase, stagger: stag }, at);
      if (opts.noMirror) return;
      const outAt =
        m.outAt != null
          ? holdEnd + m.outAt
          : holdEnd + (inEnd - (at + m.dur)) - stag * (m.els.length - 1);
      tl.fromTo(
        m.els,
        shown,
        {
          ...m.from,
          duration: m.dur,
          ease: reverseEase(inEase),
          stagger: stag ? { each: stag, from: "end" } : 0,
          immediateRender: false,
        },
        outAt,
      );
    });
    tl.to({}, { duration: total }, 0);

    // Number tickers ride the same timeline: count up on arrival, back down on departure.
    if (ticks.length) {
      ticks.forEach((el) => {
        if (el._tkSrc == null) el._tkSrc = el.textContent ?? "";
        el.textContent = el._tkSrc;
        const parts = el._tkSrc.match(/(\d[\d,]*(?:\.\d+)?)|(\D+)/g) || [];
        el._tk = parts.map((p) => {
          if (!/\d/.test(p)) return { s: p };
          const mm = /\.(\d+)/.exec(p);
          const n = parseFloat(p.replace(/,/g, ""));
          const d = mm ? mm[1].length : 0;
          let st = 0;
          if (n > 20) {
            st = Math.max(Math.ceil(n * 0.55), Math.pow(10, String(Math.round(n)).length - 1));
            if (st >= n) st = n - 1;
          }
          return { n, d, st };
        });
      });
      const stt = { p: 0 };
      const render = () => {
        ticks.forEach((el) => {
          let s = "";
          el._tk!.forEach((t) => {
            if (t.s != null) {
              s += t.s;
              return;
            }
            const v = t.st! + (t.n! - t.st!) * stt.p;
            s += t.d ? v.toFixed(t.d) : Math.round(v).toLocaleString("en-AU");
          });
          el.textContent = s;
        });
      };
      render();
      const TICK_AT = opts.tickAt != null ? opts.tickAt : Math.min(1.5, inEnd * 0.35);
      const TICK_DUR = Math.max(1, Math.min(opts.tickDur || 3.2, inEnd - TICK_AT));
      tl.to(stt, { p: 1, ease: "power2.out", onUpdate: render, duration: TICK_DUR }, TICK_AT);
      if (!opts.noMirror) {
        tl.to(
          stt,
          { p: 0, ease: "power2.in", onUpdate: render, duration: TICK_DUR, immediateRender: false },
          total - TICK_AT - TICK_DUR,
        );
      }
    }
  }

  /* ===================== CHOREOGRAPHY (one vocabulary) ===================== */
  function chapterMoves(chapter: Ed): { moves: Move[]; ticks: Ed[] } {
    const moves: Move[] = [];
    let ticks: Ed[] = [];
    const isMobile = window.matchMedia(MOBILE_Q).matches;

    if (chapter.classList.contains("form-chapter")) {
      if (isMobile) {
        const fCard = chapter.querySelector(".hero-form-card");
        if (fCard) {
          moves.push({ els: [fCard], from: { y: 70, opacity: 0 }, dur: 2.4, ease: "power2.out", at: 0.3 });
          moves.push({ els: [fCard], from: { filter: "blur(8px)" }, dur: 2.8, ease: "power1.out", at: 0.3 });
        }
      }
      return { moves, ticks };
    }

    const dir = (i: number) => (i % 2 ? 1 : -1) * Math.max(window.innerWidth, 1) * 0.28;

    // Contact chapter: only eyebrow + heading take the signature reveal.
    if (chapter.classList.contains("contact-chapter")) {
      const ceb = toArray(".eyebrow", chapter);
      if (ceb.length) {
        moves.push({ els: ceb, from: { x: 200, opacity: 0 }, dur: 1.8, ease: "power3.out", at: 0.2 });
        moves.push({ els: ceb, from: { filter: "blur(9px)" }, dur: 2.2, ease: "power1.out", at: 0.2 });
      }
      let ch: HTMLElement[] = [];
      toArray<Ed>("h2", chapter).forEach((h) => (ch = ch.concat(lines(h))));
      if (ch.length) {
        moves.push({ els: ch, from: { x: dir, opacity: 0 }, dur: 4.4, ease: "power3.out", at: 0.1 });
        moves.push({ els: ch, from: { filter: "blur(22px)" }, dur: 4.5, ease: "power1.out", at: 0 });
      }
      return { moves, ticks };
    }

    const owned = (el: Element) =>
      el.closest(".hero-form-card") ||
      el.closest(".intro-figures") ||
      el.closest("dl") ||
      el.closest("#content") ||
      el.closest("[data-rail]") ||
      el.closest(".precinct-note");
    const body = (sel: string) => toArray(sel, chapter).filter((el) => !owned(el));

    // Chapter plate — title drops first, then the numeral slides up from behind it.
    const snText = toArray(".sn-text", chapter);
    const snNum = toArray(".sn-num", chapter);
    if (snText.length) {
      moves.push({ els: snText, from: { yPercent: -240 }, dur: 1.4, ease: "power3.out", at: 0 });
      moves.push({ els: snText, from: { filter: "blur(6px)" }, dur: 2, ease: "power1.out", at: 0 });
    }
    if (snNum.length) {
      moves.push({ els: snNum, from: { yPercent: 110 }, dur: 2.4, ease: "power3.out", at: 0.9 });
      moves.push({ els: snNum, from: { filter: "blur(6px)" }, dur: 3, ease: "power1.out", at: 0.9 });
    }

    // Heading — lines enter from alternating sides with a long held blur.
    let hLines: HTMLElement[] = [];
    toArray<Ed>("h1,h2,h3", chapter).forEach((h) => {
      if (!owned(h)) hLines = hLines.concat(lines(h));
    });
    if (hLines.length) {
      moves.push({ els: hLines, from: { x: dir, opacity: 0 }, dur: 4.4, ease: "power3.out", at: 0.1 });
      moves.push({ els: hLines, from: { filter: "blur(22px)" }, dur: 4.5, ease: "power1.out", at: 0 });
    }

    // Eyebrow — small label from the right with blur (not those inside stat blocks).
    const eb = toArray(".eyebrow", chapter).filter((el) => !owned(el) && !el.closest(".figs"));
    if (eb.length) {
      moves.push({ els: eb, from: { x: 220, opacity: 0 }, dur: 1.8, ease: "power3.out", at: 1.6, stagger: 0.15 });
      moves.push({ els: eb, from: { filter: "blur(9px)" }, dur: 2.2, ease: "power1.out", at: 1.6, stagger: 0.15 });
    }
    const figEb = toArray(".figs .figs-eyebrow .eyebrow", chapter).filter((el) => !owned(el));
    if (figEb.length) {
      moves.push({ els: figEb, from: { yPercent: -130 }, dur: 1.8, ease: "power3.out", at: 3.2 });
      moves.push({ els: figEb, from: { filter: "blur(6px)" }, dur: 2.4, ease: "power1.out", at: 3.2 });
    }

    // Stat block — hairline + numbers descend together.
    const figWrap = toArray(".intro-figures, .figs", chapter).filter((el) => !owned(el));
    if (figWrap.length) {
      moves.push({ els: figWrap, from: { y: -110, opacity: 0 }, dur: 2.6, ease: "power2.out", at: 1.5 });
      moves.push({ els: figWrap, from: { filter: "blur(7px)" }, dur: 2.9, ease: "power1.out", at: 1.5 });
      ticks = ticks.concat(
        toArray<Ed>(".intro-figures strong, .figs strong, [data-ticker]", chapter).filter((el) => !owned(el)),
      );
    }

    // Body copy rises from below with blur, gently cascaded.
    const copy = body("p:not(.eyebrow), .finish-note span, .collection-copy a");
    if (copy.length) {
      moves.push({ els: copy, from: { y: 46, opacity: 0 }, dur: 2.2, ease: "power2.out", at: 1.7, stagger: 0.12 });
      moves.push({ els: copy, from: { filter: "blur(7px)" }, dur: 2.6, ease: "power1.out", at: 1.7, stagger: 0.12 });
    }

    // Lists rise as whole units.
    const lists = toArray("dl, .amenity-columns, .place-copy ul, .tags", chapter);
    if (lists.length) {
      moves.push({ els: lists, from: { y: 60, opacity: 0 }, dur: 2.3, ease: "power2.out", at: 1.9, stagger: 0.18 });
      moves.push({ els: lists, from: { filter: "blur(7px)" }, dur: 2.7, ease: "power1.out", at: 1.9, stagger: 0.18 });
    }

    // A sideways rail rises as one block.
    const rails = toArray("[data-rail]", chapter);
    if (rails.length) {
      moves.push({ els: rails, from: { y: 60, opacity: 0 }, dur: 2.4, ease: "power2.out", at: 1.6 });
    }

    // Location line resolves in place.
    const locLine = toArray(".location-line", chapter);
    if (locLine.length) {
      moves.push({ els: locLine, from: { opacity: 0, filter: "blur(6px)" }, dur: 2.2, ease: "power2.out", at: 2.1 });
    }

    return { moves, ticks };
  }

  /* ---------------------------- HERO ---------------------------- */
  function hero() {
    const wrap = document.querySelector<HTMLElement>(".hero-copy");
    if (!wrap) return;
    const eyebrow = wrap.querySelector(".eyebrow");
    const h1 = wrap.querySelector<Ed>("h1");
    if (!eyebrow || !h1) return;
    const hLines = lines(h1);
    const small = toArray(".hero-bottom p, .hero-bottom .round-link, .hero-bottom .hero-brochure", wrap);
    const wordmark = document.querySelector(".site-header .wordmark");
    const formCard = document.querySelector<HTMLElement>(".hero-form-card");
    const dir = (i: number) => (i % 2 ? 1 : -1) * Math.max(window.innerWidth, 1) * 0.28;
    const shown = (keys: string[]) => {
      const o: gsap.TweenVars = {};
      keys.forEach((k) => (o[k] = SHOWN[k]));
      return o;
    };

    function heroOut() {
      const tl = gsap.timeline({
        defaults: { ease: "power2.in" },
        scrollTrigger: { trigger: ".hero", start: "top top", end: "40% top", scrub: 1.2 },
      });
      tl.fromTo(hLines, shown(["filter"]), { filter: "blur(14px)", duration: 0.5, ease: "power2.out" }, 0);
      tl.fromTo(hLines, shown(["x", "opacity"]), { x: dir, opacity: 0, duration: 1, ease: "power2.out" }, 0);
      tl.fromTo(eyebrow, shown(["y", "filter"]), { y: 46, filter: "blur(9px)", duration: 0.4, ease: "power2.out" }, 0);
      tl.fromTo(eyebrow, shown(["opacity"]), { opacity: 0, duration: 0.95, ease: "power1.out" }, 0);
      tl.fromTo(
        small,
        shown(["y", "opacity", "filter"]),
        { y: -26, opacity: 0, filter: "blur(7px)", stagger: 0.08 },
        0.1,
      );
    }

    const entrance = gsap.timeline({ paused: true, defaults: { ease: "power3.out" }, onComplete: heroOut });
    entrance
      .timeScale(1.5)
      .from(wordmark, { opacity: 0, filter: "blur(10px)", y: -8, duration: 3.6, ease: "power1.out" }, 0)
      .from(eyebrow, { y: 46, opacity: 0, duration: 1.82 }, 1.6)
      .from(eyebrow, { filter: "blur(9px)", duration: 2.9, ease: "power1.out" }, 1.6)
      .from(hLines, { x: dir, opacity: 0, duration: 2.6, ease: "expo.out" }, 0.05)
      .from(hLines, { filter: "blur(16px)", duration: 3.06, ease: "power1.out" }, 0.05)
      .from(small, { y: 46, opacity: 0, duration: 1.82, stagger: 0.15 }, 1.6)
      .from(small, { filter: "blur(9px)", duration: 2.9, ease: "power1.out", stagger: 0.15 }, 1.6)
      .from(".header-ctas .mbtn", { opacity: 0, filter: "blur(8px)", duration: 1.7, stagger: 0.12, ease: "power2.out", clearProps: "filter,opacity" }, 1.6)
      .from(".menu-button", { opacity: 0, filter: "blur(8px)", duration: 1.6, ease: "power2.out", clearProps: "filter,opacity" }, 1.7);
    heroPlayers.push(entrance);
    if (heroReleased) startHero(entrance);

    if (formCard) {
      const mm = matchMedia();
      mm.add("(min-width:1051px)", () => {
        let exit: gsap.core.Tween | null = null;
        const fin = gsap.from(formCard, {
          y: 90,
          opacity: 0,
          scale: 0.97,
          filter: "blur(12px)",
          duration: 2.2,
          ease: "power3.out",
          transformOrigin: "50% 100%",
          paused: true,
          onComplete: () => {
            exit = gsap.fromTo(
              formCard,
              { y: 0, opacity: 1, filter: "blur(0px)" },
              {
                y: -120,
                opacity: 0,
                filter: "blur(10px)",
                ease: "power2.out",
                immediateRender: false,
                scrollTrigger: { trigger: ".hero", start: "3% top", end: "33% top", scrub: 1.2 },
              },
            );
          },
        });
        heroPlayers.push(fin);
        if (heroReleased) startHero(fin);
        return () => {
          if (exit) {
            exit.scrollTrigger?.kill();
            exit.kill();
          }
        };
      });
      mm.add("(min-width:801px) and (max-width:1050px)", () => {
        const tl = gsap.timeline({ scrollTrigger: { trigger: formCard, start: "top 95%", end: "top -22%", scrub: 1 } });
        tl.fromTo(
          formCard,
          { xPercent: 120, rotation: 22, opacity: 0 },
          { xPercent: 0, rotation: 0, opacity: 1, ease: "power3.out", duration: 2, transformOrigin: "50% 50%" },
          0,
        );
        tl.to({}, { duration: 1.5 });
        tl.fromTo(
          formCard,
          { xPercent: 0, rotation: 0, opacity: 1 },
          { xPercent: -120, rotation: -22, opacity: 0, ease: "power3.in", duration: 2, transformOrigin: "50% 50%", immediateRender: false },
        );
      });
    }
  }

  /* ============================ CHAPTER NAV ============================ */
  function linkTargets() {
    return toArray<HTMLAnchorElement>('a[href^="#"]').filter((a) => {
      const h = a.getAttribute("href") ?? "";
      return h.length > 1 && (h === "#top" || !!document.getElementById(h.slice(1)));
    });
  }
  function stopForHref(id: string, chapters: Ed[]): number {
    chapterStops();
    if (id === "#top") return 0;
    const target = document.getElementById(id.slice(1));
    if (!target) return -1;
    for (const ch of chapters) if (ch === target || ch.contains(target)) return ch._stop ?? -1;
    return -1;
  }
  function nearest(pos: number) {
    const arr = chapterStops();
    let b = 0;
    let d = Infinity;
    arr.forEach((t, i) => {
      const dd = Math.abs(t - pos);
      if (dd < d) {
        d = dd;
        b = i;
      }
    });
    return b;
  }

  function chapterNav() {
    matchMedia().add("(min-width:801px)", () => {
      const chapters = toArray<Ed>(".chapter");
      if (chapters.length < 2) return;
      let locked = false;
      let lockTimer: ReturnType<typeof setTimeout>;
      let tween: gsap.core.Tween | null = null;
      let current = 0;
      const local: Array<() => void> = [];
      const listen = (t: Window | Document, type: string, fn: EventListener, o?: AddEventListenerOptions | boolean) => {
        t.addEventListener(type, fn, o);
        local.push(() => t.removeEventListener(type, fn, o));
      };

      function glideTo(i: number, dur?: number, ease?: string) {
        const arr = chapterStops();
        i = Math.max(0, Math.min(arr.length - 1, i));
        current = i;
        locked = true;
        const p = { v: y() };
        tween?.kill();
        tween = gsap.to(p, {
          v: arr[i],
          duration: dur || NAV.dur,
          ease: ease || NAV.ease,
          overwrite: true,
          onUpdate: () => setY(p.v),
          onComplete: () => {
            locked = false;
          },
        });
        clearTimeout(lockTimer);
        lockTimer = setTimeout(() => (locked = false), (dur || NAV.dur) * 1000 + 250);
      }
      function step(d: number) {
        if (locked) return;
        current = nearest(y());
        glideTo(current + d);
      }
      /** The sideways rail of the chapter being rested on, if it has one. */
      const restingRail = () => {
        const at = nearest(y());
        return chapters.find((ch) => ch._stop === at)?.querySelector<HTMLElement>("[data-rail]") ?? null;
      };
      const railCanMove = (rail: HTMLElement, d: number) =>
        d > 0 ? rail.scrollLeft < rail.scrollWidth - rail.clientWidth - 2 : rail.scrollLeft > 2;
      // A trackpad flick keeps sending events after the rail stops: they mustn't change chapter.
      let railUntil = 0;
      const onWheel = (e: Event) => {
        const we = e as WheelEvent;
        e.preventDefault();
        if (locked || modalOpen()) return;
        const sideways = Math.abs(we.deltaX) > Math.abs(we.deltaY);
        const delta = (sideways ? we.deltaX : we.deltaY) * (we.deltaMode === 1 ? 40 : 1);
        if (!delta) return;
        const rail = restingRail();
        const now = performance.now();
        if (rail && railCanMove(rail, delta)) {
          rail.scrollLeft += delta;
          railUntil = now + 350;
          return;
        }
        // A sideways swipe never changes chapter.
        if (sideways) return;
        if (rail && now < railUntil) {
          railUntil = now + 200;
          return;
        }
        step(delta > 0 ? 1 : -1);
      };
      const onKey = (e: Event) => {
        const ke = e as KeyboardEvent;
        if (ke.metaKey || ke.ctrlKey || ke.altKey || modalOpen()) return;
        const t = ke.target as HTMLElement | null;
        if (t && (t.matches?.("input,textarea,select,[role=combobox],[role=listbox],[role=option],[role=dialog] *") || t.isContentEditable)) return;
        if (ke.key === "ArrowRight" || ke.key === "ArrowLeft") {
          const rail = restingRail();
          if (!rail || locked) return;
          ke.preventDefault();
          const card = rail.firstElementChild as HTMLElement | null;
          rail.scrollBy({ left: (ke.key === "ArrowRight" ? 1 : -1) * ((card?.offsetWidth ?? 300) + 20), behavior: "smooth" });
        } else if (ke.key === " " && t?.matches?.("button,a")) {
          // Space presses the focused control.
          return;
        } else if (ke.key === "ArrowDown" || ke.key === "PageDown" || ke.key === " ") {
          ke.preventDefault();
          step(1);
        } else if (ke.key === "ArrowUp" || ke.key === "PageUp") {
          ke.preventDefault();
          step(-1);
        } else if (ke.key === "Home") {
          ke.preventDefault();
          glideTo(0);
        } else if (ke.key === "End") {
          ke.preventDefault();
          glideTo(1e9);
        }
      };
      const onLinkClick = (e: Event) => {
        const a = e.currentTarget as HTMLAnchorElement;
        const id = a.getAttribute("href");
        if (!id || id.charAt(0) !== "#" || id === "#") return;
        const si = stopForHref(id, chapters);
        if (si < 0) return;
        e.preventDefault();
        const jump = Math.abs(si - nearest(y()));
        glideTo(si, Math.min(NAV.dur + (jump - 1) * 0.18, 2.2));
      };
      const links = linkTargets();
      links.forEach((a) => a.addEventListener("click", onLinkClick));

      // Scrollbar grab → release settles into the nearest chapter with matched momentum.
      let holding = false;
      const isBarGrab = (e: PointerEvent | MouseEvent) =>
        e.clientX >= document.documentElement.clientWidth ||
        e.target === document.documentElement ||
        e.target === document.body;
      const onDown = (e: Event) => {
        if (!isBarGrab(e as PointerEvent)) return;
        holding = true;
        if (tween) {
          tween.kill();
          locked = false;
        }
      };
      const onUp = () => {
        if (!holding) return;
        holding = false;
        const v = smoother ? smoother.getVelocity() : 0;
        const arr = chapterStops();
        const i = Math.max(0, Math.min(arr.length - 1, nearest(y() + v * NAV.settleCoast)));
        const D = arr[i] - y();
        if (Math.abs(D) < 6) return;
        const speed = Math.abs(v);
        const dur = speed > 60 ? (Math.abs(D) * NAV.settleV0) / speed : NAV.dur;
        glideTo(i, Math.max(NAV.settleDur, Math.min(dur, 1.6)), NAV.settleEase);
      };

      listen(window, "wheel", onWheel, { passive: false });
      listen(window, "keydown", onKey);
      listen(window, "pointerdown", onDown, true);
      listen(window, "pointerup", onUp, true);
      listen(window, "mousedown", onDown, true);
      listen(window, "mouseup", onUp, true);
      navGlide = glideTo;
      return () => {
        navGlide = null;
        local.forEach((f) => f());
        links.forEach((a) => a.removeEventListener("click", onLinkClick));
        tween?.kill();
        clearTimeout(lockTimer);
      };
    });
  }

  function touchNav() {
    matchMedia().add(MOBILE_Q, () => {
      const chapters = toArray<Ed>(".chapter");
      if (chapters.length < 2) return;
      let tween: gsap.core.Tween | null = null;

      function glide(i: number, dur: number, ease: string) {
        const arr = chapterStops();
        i = Math.max(0, Math.min(arr.length - 1, i));
        const p = { v: y() };
        tween?.kill();
        tween = gsap.to(p, { v: arr[i], duration: dur, ease, overwrite: true, onUpdate: () => setY(p.v) });
      }

      const menu = document.querySelector("[data-mobile-menu]");
      const lastPanel = menu?.querySelector(".mm-panels i");
      const onLinkClick = (e: Event) => {
        const a = e.currentTarget as HTMLAnchorElement;
        const id = a.getAttribute("href");
        if (!id || id.charAt(0) !== "#" || id === "#") return;
        const si = stopForHref(id, chapters);
        if (si < 0) return;
        e.preventDefault();
        const go = () => {
          const jump = Math.abs(si - nearest(y()));
          glide(si, Math.min(NAV.dur + (jump - 1) * 0.18, 2.2), NAV.ease);
        };
        if (menu && menu.contains(a) && lastPanel) {
          // The menu closes on this same click; travel once the last stripe has cleared.
          let done = false;
          const fire = () => {
            if (done) return;
            done = true;
            go();
          };
          const onEnd = (ev: Event) => {
            if ((ev as TransitionEvent).propertyName !== "transform") return;
            lastPanel.removeEventListener("transitionend", onEnd);
            fire();
          };
          lastPanel.addEventListener("transitionend", onEnd);
          setTimeout(fire, 950);
        } else go();
      };
      const links = linkTargets();
      links.forEach((a) => a.addEventListener("click", onLinkClick));

      // A finger on a rail goes one way or the other, decided by how the swipe starts.
      let rail: HTMLElement | null = null;
      let axis: "x" | "y" | null = null;
      const decide = (self: { x?: number; y?: number; startX?: number; startY?: number }) => {
        if (!rail || axis) return;
        const dx = Math.abs((self.x ?? 0) - (self.startX ?? 0));
        const dy = Math.abs((self.y ?? 0) - (self.startY ?? 0));
        if (dx + dy > 8) axis = dx > dy ? "x" : "y";
      };

      const obs = ScrollTrigger.observe({
        target: document.documentElement,
        type: "touch",
        preventDefault: true,
        tolerance: 4,
        onPress: (self) => {
          tween?.kill();
          rail = (self.event?.target as Element | null)?.closest?.<HTMLElement>("[data-rail]") ?? null;
          axis = null;
        },
        onChangeX: (self) => {
          decide(self);
          if (axis === "x" && rail && !modalOpen()) rail.scrollLeft -= self.deltaX;
        },
        onChangeY: (self) => {
          decide(self);
          if ((rail && axis !== "y") || modalOpen()) return;
          setY(y() - self.deltaY);
        },
        onRelease: (self) => {
          if (modalOpen()) return;
          if (rail && axis === "x") {
            rail.scrollBy({ left: -self.velocityX * 0.2, behavior: "smooth" });
            return;
          }
          const v = -self.velocityY;
          const coast = TOUCH.coast;
          const throwV = TOUCH.throwVelocity;
          const arr = chapterStops();
          let i = nearest(y() + v * coast);
          if (Math.abs(v) > throwV && i === nearest(y())) i = nearest(y()) + (v > 0 ? 1 : -1);
          i = Math.max(0, Math.min(arr.length - 1, i));
          const D = arr[i] - y();
          if (Math.abs(D) < 6) return;
          const speed = Math.abs(v);
          const dur = speed > 60 ? (Math.abs(D) * NAV.settleV0) / speed : NAV.dur;
          const maxDur = 1.6 * Math.max(1, Math.abs(D) / window.innerHeight);
          if (dur > maxDur) glide(i, NAV.dur * Math.max(1, Math.abs(D) / window.innerHeight), NAV.ease);
          else glide(i, Math.max(NAV.settleDur, dur), NAV.settleEase);
        },
      });
      navGlide = glide;
      return () => {
        navGlide = null;
        obs.kill();
        tween?.kill();
        links.forEach((a) => a.removeEventListener("click", onLinkClick));
      };
    });
  }

  /* ============================ PRELOADER ============================ */
  function preloader() {
    const pre = document.querySelector<HTMLElement>("[data-preloader]");
    if (!pre) {
      releaseHero();
      return;
    }
    document.body.classList.add("pl-active");
    toTop();
    const logo = pre.querySelector<HTMLElement>(".pl-logo img");
    const pctEl = pre.querySelector<HTMLElement>("[data-pl-pct]");
    const MAXBLUR = 22;
    const shown = { v: 0 };
    let revealed = false;
    const start = performance.now();

    const paint = () => {
      if (logo) logo.style.filter = `invert(1) blur(${((1 - shown.v) * MAXBLUR).toFixed(2)}px)`;
      if (pctEl) pctEl.textContent = String(Math.round(shown.v * 100));
    };
    paint();

    const isMobile = window.matchMedia(MOBILE_Q).matches;
    const heroVid = document.querySelector<HTMLVideoElement>(
      isMobile ? ".hero .hero-media-mobile" : ".hero [data-hero-intro]",
    );
    const poster = heroVid?.getAttribute("poster");
    const units: Array<(done: () => void) => void> = [
      (done) => {
        if (!heroVid) return done();
        if (heroVid.readyState >= 3) return done();
        const fn = () => {
          heroVid.removeEventListener("canplay", fn);
          heroVid.removeEventListener("loadeddata", fn);
          heroVid.removeEventListener("error", fn);
          done();
        };
        heroVid.addEventListener("canplay", fn);
        heroVid.addEventListener("loadeddata", fn);
        heroVid.addEventListener("error", fn);
        try {
          heroVid.load();
        } catch {}
      },
      (done) => {
        (document.fonts?.ready ?? Promise.resolve()).then(() => done());
      },
      (done) => {
        if (!poster) return done();
        const im = new Image();
        im.onload = im.onerror = () => done();
        im.src = poster;
      },
    ];
    const total = units.length;
    let count = 0;

    function bump() {
      count++;
      gsap.to(shown, {
        v: count / total,
        duration: 0.8,
        ease: "power2.out",
        overwrite: "auto",
        onUpdate: paint,
        onComplete: () => {
          if (count >= total) maybeReveal();
        },
      });
    }
    function maybeReveal() {
      if (revealed || disposed) return;
      revealed = true;
      const wait = Math.max(0, 550 - (performance.now() - start)) / 1000 + 0.35;
      gsap.delayedCall(wait, doReveal);
    }
    function doReveal() {
      gsap
        .timeline({
          onComplete: () => {
            document.body.classList.remove("pl-active");
            document.body.classList.add("pl-done");
            ScrollTrigger.refresh();
            deepLinkSettle();
          },
        })
        .to(pre!.querySelector(".pl-logo"), { opacity: 0, duration: 0.5, ease: "power2.in" }, 0)
        .add(() => {
          pre!.classList.add("lift");
          deepLinkPlace();
        }, 0.15)
        .add(releaseHero, 1.15)
        .to({}, { duration: 0.5 });
    }
    units.forEach((u) => u(bump));
    gsap.delayedCall(5, () => {
      if (!revealed) gsap.to(shown, { v: 1, duration: 0.4, onUpdate: paint, onComplete: maybeReveal });
    });
  }

  // Non-hero videos begin fetching as their chapter approaches.
  function chapterVideos() {
    toArray<HTMLVideoElement>(".chapter video").forEach((v) => {
      if (v.closest(".hero") || v.preload === "auto") return;
      ScrollTrigger.create({
        trigger: v,
        start: "top bottom+=100%",
        once: true,
        onEnter: () => {
          try {
            v.preload = "auto";
            v.load();
          } catch {}
        },
      });
    });
  }

  /* ---- BUILD ---- */
  function build() {
    if (disposed || edBuilt) return;
    hero();
    toArray<Ed>(".chapter").forEach((ch) => {
      if (ch.classList.contains("hero")) return;
      const spec = chapterMoves(ch);
      reveal(ch, spec.moves, spec.ticks);
    });
    chapterNav();
    touchNav();
    chapterVideos();
    ScrollTrigger.refresh();
    edBuilt = true;
    lastBuildW = window.innerWidth;
  }

  /* ===================== RESIZE RE-SPLIT ===================== */
  function rebuildChapterReveals() {
    lastBuildW = window.innerWidth;
    toArray<Ed>(".chapter").forEach((ch) => {
      if (ch.classList.contains("hero")) return;
      toArray<Ed>("h1,h2,h3", ch).forEach((h) => {
        if (h._edSplit) {
          try {
            h._edSplit.revert();
          } catch {}
          h._edSplit = null;
          h._edLines = null;
        }
      });
      ScrollTrigger.getAll().forEach((t) => {
        if (t.trigger === ch) {
          t.animation?.kill();
          t.kill();
        }
      });
      gsap.set(
        toArray(".sn-num, .sn-text, .eyebrow, .figs, .intro-figures, .hero-form-card, p, .tags, dl, .amenity-columns, .place-copy ul", ch),
        { clearProps: "all" },
      );
      const spec = chapterMoves(ch);
      reveal(ch, spec.moves, spec.ticks);
    });
    ScrollTrigger.refresh();
  }
  on(window, "resize", () => {
    if (!edBuilt) return;
    clearTimeout(resizeDeb);
    resizeDeb = setTimeout(() => {
      if (Math.abs(window.innerWidth - lastBuildW) < 24) return;
      rebuildChapterReveals();
    }, 350);
  });

  /* ---- Boot: curtain first (tracks real load); the rest builds behind it ---- */
  preloader();
  (document.fonts?.ready ?? Promise.resolve()).then(() => {
    let built = false;
    const once = () => {
      if (built) return;
      built = true;
      build();
    };
    requestAnimationFrame(once);
    setTimeout(once, 1200);
  });
  on(window, "load", () => {
    ScrollTrigger.refresh();
    if (!document.body.classList.contains("pl-done")) deepLinkPlace();
  });
  if (document.readyState === "complete") ScrollTrigger.refresh();

  return () => {
    disposed = true;
    clearTimeout(resizeDeb);
    cleanups.forEach((f) => f());
    ScrollTrigger.getAll().forEach((t) => t.kill());
    mms.forEach((m) => m.revert());
    // Restore split headings so React-owned text is pristine again.
    toArray<Ed>("h1,h2,h3").forEach((h) => {
      if (h._edSplit) {
        try {
          h._edSplit.revert();
        } catch {}
        h._edSplit = null;
        h._edLines = null;
      }
    });
    smoother?.kill();
    root.classList.remove("gsap-on");
    document.body.classList.remove("pl-active");
  };
}
