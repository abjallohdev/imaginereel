"use client";

import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";

/** A recording the studio owns, e.g. "/assets/audio/sample.mp3". Empty = a tone loop made in the browser. */
const CLIP = "";

type Engine = { analyser: AnalyserNode; stop: () => void };

/** Placeholder music: a soft chord, a bass pulse and a short tune, scheduled a little ahead. */
function toneLoop(context: AudioContext, out: AudioNode) {
  const note = (hz: number, at: number, length: number, level: number, type: OscillatorType) => {
    const osc = context.createOscillator();
    const gain = context.createGain();
    osc.type = type;
    osc.frequency.value = hz;
    gain.gain.setValueAtTime(0.0001, at);
    gain.gain.exponentialRampToValueAtTime(level, at + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + length);
    osc.connect(gain).connect(out);
    osc.start(at);
    osc.stop(at + length);
  };
  const chords = [[220, 261.6, 329.6], [174.6, 220, 261.6], [261.6, 329.6, 392], [196, 246.9, 293.7]];
  const tune = [2, 4, 3, 5, 4, 2, 6, 3];
  const STEP = 0.25;
  let step = 0;
  let next = context.currentTime + 0.05;
  const schedule = () => {
    while (next < context.currentTime + 0.3) {
      const chord = chords[Math.floor(step / 8) % chords.length];
      if (step % 8 === 0) chord.forEach((hz) => note(hz, next, STEP * 8, 0.07, "triangle"));
      if (step % 4 === 0) note(chord[0] / 4, next, 0.35, 0.35, "sine");
      note(chord[step % 3] * (tune[step % tune.length] > 4 ? 4 : 2), next, 0.22, 0.06, "sine");
      if (step % 2 === 1) note(2400 + tune[step % tune.length] * 500, next, 0.05, 0.015, "square");
      step += 1;
      next += STEP;
    }
  };
  schedule();
  const timer = setInterval(schedule, 100);
  return () => clearInterval(timer);
}

async function start(): Promise<Engine> {
  const context = new AudioContext();
  const analyser = context.createAnalyser();
  analyser.fftSize = 512;
  analyser.smoothingTimeConstant = 0.82;
  analyser.connect(context.destination);

  let halt: () => void;
  if (CLIP) {
    const audio = new Audio(CLIP);
    audio.loop = true;
    context.createMediaElementSource(audio).connect(analyser);
    await audio.play();
    halt = () => audio.pause();
  } else {
    halt = toneLoop(context, analyser);
  }
  await context.resume();
  return {
    analyser,
    stop: () => {
      halt();
      void context.close();
    },
  };
}

type Sound = { engine: Engine | null; failed: boolean; toggle: () => void; stop: () => void };

const SoundContext = createContext<Sound>({ engine: null, failed: false, toggle: () => {}, stop: () => {} });

/** Shares what is playing between the button in the text and the drawing behind it. */
export function SoundProvider({ children }: { children: ReactNode }) {
  const [engine, setEngine] = useState<Engine | null>(null);
  const [failed, setFailed] = useState(false);
  const busy = useRef(false);

  useEffect(() => {
    if (!engine) return;
    const hidden = () => document.hidden && setEngine(null);
    document.addEventListener("visibilitychange", hidden);
    return () => {
      document.removeEventListener("visibilitychange", hidden);
      engine.stop();
    };
  }, [engine]);

  async function toggle() {
    if (engine) return setEngine(null);
    if (busy.current) return;
    busy.current = true;
    try {
      setEngine(await start());
      setFailed(false);
    } catch {
      setFailed(true);
    }
    busy.current = false;
  }

  return <SoundContext value={{ engine, failed, toggle, stop: () => setEngine(null) }}>{children}</SoundContext>;
}

export function SoundButton() {
  const { engine, failed, toggle } = useContext(SoundContext);
  return (
    <div className="viz">
      <button type="button" onClick={toggle} aria-pressed={Boolean(engine)}>
        {engine ? "Stop sound" : "Play sound"}
      </button>
      {failed ? <p role="status">Sound couldn’t play on this device.</p> : null}
    </div>
  );
}

const BARS = 56;
/** Rows of bars from the furthest to the nearest: how big, how high up, how solid. */
const ROWS = [
  { size: 0.5, lift: 0.1, alpha: 0.1, shift: 2.4 },
  { size: 0.72, lift: 0.055, alpha: 0.2, shift: 1.2 },
  { size: 1, lift: 0, alpha: 0.55, shift: 0 },
];

/** The shape of the wave when nothing is playing, from 0 to 1. */
const resting = (i: number, time: number) =>
  (0.35 + 0.65 * Math.abs(Math.sin(i * 0.17 + time * 0.25))) * (0.45 + 0.55 * Math.abs(Math.sin(i * 1.9 - time * 0.4))) * 0.45;

/** Draws one frame: glow, rings, then the bars standing in three rows. */
function paint(pen: CanvasRenderingContext2D, width: number, height: number, time: number, levels: number[], ripples: number[]) {
  const sky = pen.createLinearGradient(0, 0, width, height);
  sky.addColorStop(0, "#0d0913");
  sky.addColorStop(0.55, "#1d0f1f");
  sky.addColorStop(1, "#0b080f");
  pen.fillStyle = sky;
  pen.fillRect(0, 0, width, height);

  const narrow = width < height;
  const x = width * (narrow ? 0.86 : 0.66);
  const y = height * (narrow ? 0.3 : 0.4);
  const reach = Math.max(width, height) * 0.62;
  const bass = levels[BARS / 2];
  // Jumps to 1 on each bass note and dies away before the next.
  const last = ripples.at(-1);
  const kick = last === undefined ? 0 : 0.4 * Math.exp(-(time - last) * 5);
  const glow = pen.createRadialGradient(x, y, 0, x, y, reach);
  glow.addColorStop(0, `rgba(${122 + Math.round(kick * 50)}, 49, ${84 + Math.round(kick * 20)}, ${0.75 + kick * 0.25})`);
  glow.addColorStop(1, "rgba(122, 49, 84, 0)");
  pen.fillStyle = glow;
  pen.fillRect(0, 0, width, height);

  const ring = (radius: number, colour: string, alpha: number, thick: number) => {
    pen.strokeStyle = `rgba(${colour}, ${alpha})`;
    pen.lineWidth = thick;
    pen.beginPath();
    pen.arc(x, y, radius, 0, Math.PI * 2);
    pen.stroke();
  };
  for (let i = 0; i < 9; i++) {
    // A slow pulse that travels outwards, one ring after the next.
    const beat = (Math.sin(time * 1.1 - i * 0.75) + 1) / 4;
    // The inner rings are hit hardest.
    const hit = kick * (1 - i * 0.07);
    const radius = reach * (0.09 + i * 0.112) * (1 + beat * 0.022 + bass * 0.02 + hit * 0.11);
    const colour = i % 2 ? "196, 92, 146" : "232, 184, 112";
    const alpha = 0.55 * Math.min(1, Math.max(0.06, 0.62 - i * 0.065) * (0.65 + beat * 0.55 + hit * 1.3));
    ring(radius, colour, alpha * 0.22, 7 + beat * 5 + hit * 22); // soft halo
    ring(radius, colour, alpha, 1.4 + beat + hit * 3.5);
  }
  // One ripple for every bass note that has just sounded.
  for (const born of ripples) {
    const age = (time - born) / 1.6;
    if (age < 1) ring(reach * (0.06 + age * 0.95), "255, 214, 150", (1 - age) * 0.3, 1 + (1 - age) * 3);
  }

  const floor = height * (narrow ? 0.6 : 0.64);
  const middle = width / 2;
  for (const row of ROWS) {
    // Phones get half as many bars, so each is thick enough to show its depth.
    const every = narrow ? 2 : 1;
    const count = BARS / every;
    const step = (width * 1.04 * row.size) / count;
    const wide = step * 0.36;
    const depth = wide * 0.7;
    const base = floor - height * row.lift;
    for (let i = 0; i < count; i++) {
      const left = middle + (i - count / 2) * step * (row.size < 1 ? 1 / row.size : 1) + row.shift * step;
      if (left < -step || left > width + step) continue;
      const level = levels[(i * every + Math.round(row.shift * 3)) % BARS];
      const half = Math.max(2, level * height * 0.17 * row.size);
      // Each side face leans towards the middle of the screen, which gives the depth.
      const lean = ((middle - left) / middle) * depth;
      // Fainter behind the words.
      const fade = 0.55 + 0.45 * Math.min(1, Math.abs(left - middle) / (width * 0.3));
      const alpha = row.alpha * fade;
      const top = base - half;
      const face = (colour: string, points: number[]) => {
        pen.fillStyle = `rgba(${colour}, ${alpha})`;
        pen.beginPath();
        pen.moveTo(points[0], points[1]);
        for (let n = 2; n < points.length; n += 2) pen.lineTo(points[n], points[n + 1]);
        pen.fill();
      };
      const side = lean >= 0 ? left + wide : left;
      face("112, 66, 32", [side, top, side + lean, top - depth, side + lean, base + half - depth, side, base + half]);
      face("255, 214, 150", [left, top, left + lean, top - depth, left + wide + lean, top - depth, left + wide, top]);
      face("196, 134, 66", [left, top, left + wide, top, left + wide, base + half, left, base + half]);
    }
  }
}

/** Takes the place of the section's picture: waves and rings that move, and react when playing. */
export function SoundBackdrop() {
  const canvas = useRef<HTMLCanvasElement>(null);
  const { engine, stop } = useContext(SoundContext);
  const stopRef = useRef(stop);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    stopRef.current = stop;
  });

  // Nothing is drawn, and nothing plays, while the section is off screen.
  useEffect(() => {
    let was = false;
    const seen = new IntersectionObserver(([entry]) => {
      setVisible(entry.isIntersecting);
      if (was && !entry.isIntersecting) stopRef.current();
      was = entry.isIntersecting;
    });
    seen.observe(canvas.current!);
    return () => seen.disconnect();
  }, []);

  useEffect(() => {
    const el = canvas.current;
    const pen = el?.getContext("2d", { alpha: false });
    if (!el || !pen) return;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const heard = new Uint8Array(engine?.analyser.frequencyBinCount ?? 0);
    const levels = Array.from({ length: BARS }, (_, i) => resting(i, 0));
    let ripples: number[] = [];
    let usual = 0;
    let frame = 0;

    const draw = (now = 0) => {
      const time = still ? 0 : now / 1000;
      const scale = Math.min(window.devicePixelRatio || 1, 1.5);
      const width = el.clientWidth;
      const height = el.clientHeight;
      if (el.width !== Math.round(width * scale) || el.height !== Math.round(height * scale)) {
        el.width = Math.round(width * scale);
        el.height = Math.round(height * scale);
      }
      pen.setTransform(scale, 0, 0, scale, 0, 0);
      if (!still) {
        engine?.analyser.getByteFrequencyData(heard);
        for (let i = 0; i < BARS; i++) {
          // Low notes in the middle, high notes towards both ends.
          const from = Math.abs(i - (BARS - 1) / 2) / (BARS / 2);
          // While playing, the resting wave stays underneath so quiet notes still move it.
          const level = engine
            ? (heard[1 + Math.floor(from ** 1.7 * 34)] / 255) ** 1.4 * 0.95 + resting(i, time) * 0.3
            : resting(i, time);
          levels[i] += (level - levels[i]) * 0.25;
        }
        if (engine) {
          const low = (heard[0] + heard[1]) / 510;
          if (low > usual * 1.12 && low > 0.2 && time - (ripples.at(-1) ?? 0) > 0.4) ripples.push(time);
          usual += (low - usual) * 0.08;
          ripples = ripples.filter((born) => time - born < 1.6);
        }
      }
      paint(pen, width, height, time, levels, ripples);
      if (!still && visible) frame = requestAnimationFrame(draw);
    };
    draw(performance.now());
    const again = () => still && draw();
    window.addEventListener("resize", again);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("resize", again);
    };
  }, [engine, visible]);

  return <canvas ref={canvas} className="viz-backdrop" aria-hidden="true" />;
}
