"use client";

import { useCallback, useEffect, useRef } from "react";
import { spot, useScene } from "./use-scene";

const SHOOT = "stills:shoot";
const LASTS = 0.75;

/** Two short bursts of noise: the mirror going up, then back. */
function click() {
  const context = new AudioContext();
  for (const at of [0, 0.13]) {
    const buffer = context.createBuffer(1, context.sampleRate * 0.05, context.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length) ** 4;
    const source = context.createBufferSource();
    source.buffer = buffer;
    const gain = context.createGain();
    gain.gain.value = 0.5;
    source.connect(gain).connect(context.destination);
    source.start(context.currentTime + at);
  }
  setTimeout(() => void context.close(), 500);
}

/** Six blades around a six-sided opening. `open` runs from 0 (shut) to 1 (out of the way). */
function blades(pen: CanvasRenderingContext2D, width: number, height: number, x: number, y: number, open: number) {
  const hole = open * Math.hypot(width, height) * 1.1;
  const turn = (1 - open) * 1.1;
  const corner = (i: number) => {
    const angle = (i / 6) * Math.PI * 2 + turn;
    return [x + Math.cos(angle) * hole, y + Math.sin(angle) * hole] as const;
  };
  pen.fillStyle = "#0b0c10";
  pen.beginPath();
  pen.rect(0, 0, width, height);
  for (let i = 0; i <= 6; i++) pen[i ? "lineTo" : "moveTo"](...corner(i));
  pen.fill("evenodd");
  // Each blade's edge runs on past its corner.
  pen.strokeStyle = "rgba(255, 255, 255, 0.16)";
  pen.lineWidth = 1.5;
  for (let i = 0; i < 6; i++) {
    const [ax, ay] = corner(i);
    const [bx, by] = corner(i + 1);
    const long = (width + height) / Math.max(1, Math.hypot(bx - ax, by - ay));
    pen.beginPath();
    pen.moveTo(ax, ay);
    pen.lineTo(bx + (bx - ax) * long, by + (by - ay) * long);
    pen.stroke();
  }
}

/** Viewfinder marks over the Stills picture, and a shutter that fires on request. */
export function ShutterBackdrop() {
  const canvas = useRef<HTMLCanvasElement>(null);
  // Set by an event, started on the next frame so both use the same clock.
  const shot = useRef({ wanted: false, at: -10, full: false });

  const paint = useCallback((pen: CanvasRenderingContext2D, el: HTMLCanvasElement, time: number) => {
    const width = el.clientWidth;
    const height = el.clientHeight;
    const target = spot(el, 0.62, 0.471);
    if (shot.current.wanted) shot.current = { ...shot.current, wanted: false, at: time };
    const age = time ? (time - shot.current.at) / LASTS : 1;
    const firing = age >= 0 && age < 1;

    // Focus ring and crosshair on the subject; they tighten as the picture is taken.
    const ring = target.drawn * 0.17;
    const squeeze = firing ? 1 - Math.sin(age * Math.PI) * 0.14 : 1;
    pen.strokeStyle = "rgba(255, 255, 255, 0.35)";
    pen.lineWidth = 1.5;
    for (let i = 0; i < 4; i++) {
      const at = (i / 4) * Math.PI * 2 + Math.PI / 4;
      pen.beginPath();
      pen.arc(target.x, target.y, ring * 1.12 * squeeze, at - 0.28, at + 0.28);
      pen.stroke();
    }
    pen.beginPath();
    pen.moveTo(target.x - 9, target.y);
    pen.lineTo(target.x + 9, target.y);
    pen.moveTo(target.x, target.y - 9);
    pen.lineTo(target.x, target.y + 9);
    pen.stroke();

    // Frame corners, kept clear of the header.
    const edge = width < 800 ? 20 : 48;
    const top = width < 800 ? 112 : 96;
    const arm = width < 800 ? 22 : 40;
    pen.strokeStyle = "rgba(255, 255, 255, 0.4)";
    pen.beginPath();
    for (const [x, dx] of [[edge, 1], [width - edge, -1]]) {
      for (const [y, dy] of [[top, 1], [height - edge, -1]]) {
        pen.moveTo(x + arm * dx, y);
        pen.lineTo(x, y);
        pen.lineTo(x, y + arm * dy);
      }
    }
    pen.stroke();

    // The blades only close when someone asks for a shot; arriving just focuses.
    if (!firing || !shot.current.full) return;
    // Shut in the first 40%, open again after it, with one soft flash as it reopens.
    const open = age < 0.4 ? 1 - age / 0.4 : ((age - 0.4) / 0.6) ** 1.5;
    blades(pen, width, height, target.x, target.y, open);
    if (age > 0.4) {
      pen.fillStyle = `rgba(255, 250, 240, ${0.2 * (1 - (age - 0.4) / 0.6) ** 3})`;
      pen.fillRect(0, 0, width, height);
    }
  }, []);
  useScene(canvas, paint);

  useEffect(() => {
    const el = canvas.current!;
    const fire = (full: boolean) => Object.assign(shot.current, { wanted: true, full });
    const asked = () => fire(true);
    window.addEventListener(SHOOT, asked);
    // Once, when the section has mostly arrived.
    const arrived = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        fire(false);
        arrived.disconnect();
      },
      { threshold: 0.7 },
    );
    arrived.observe(el);
    return () => {
      window.removeEventListener(SHOOT, asked);
      arrived.disconnect();
    };
  }, []);

  return <canvas ref={canvas} className="scene" aria-hidden="true" />;
}

export function ShutterButton() {
  return (
    <div className="viz viz-end">
      <button
        type="button"
        onClick={() => {
          window.dispatchEvent(new Event(SHOOT));
          click();
        }}
      >
        Take a shot
      </button>
    </div>
  );
}
