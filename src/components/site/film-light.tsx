"use client";

import { useRef } from "react";
import { scatter, spot, useScene } from "./use-scene";

/** Drawn small and stretched up, which softens every edge (canvas blur filters aren't everywhere). */
const SOFTEN = 14;
let small: HTMLCanvasElement | undefined;

/** Sunlight breaking unevenly round cloud: broad and narrow shafts that swell and fade, barely moving. */
function rays(width: number, height: number, x: number, y: number, time: number) {
  small ??= document.createElement("canvas");
  small.width = Math.ceil(width / SOFTEN);
  small.height = Math.ceil(height / SOFTEN);
  const pen = small.getContext("2d")!;
  pen.scale(1 / SOFTEN, 1 / SOFTEN);
  pen.globalCompositeOperation = "lighter";
  const reach = Math.hypot(width, height);
  for (let i = 0; i < 26; i++) {
    const angle = scatter(i) * Math.PI * 2 + Math.sin(time * 0.07 + i * 1.7) * 0.035;
    const spread = 0.012 + scatter(i + 7) ** 2 * 0.11;
    const long = reach * (0.25 + scatter(i + 13) * 0.55);
    // Two slow rhythms that never quite line up, so no shaft pulses like clockwork.
    const swell = (Math.sin(time * (0.17 + scatter(i + 3) * 0.2) + i * 2.3) + Math.sin(time * 0.11 + i * 5.1) + 2) / 4;
    // The ridge stands in front of the light: shafts pointing down are weaker.
    const down = Math.max(0, Math.sin(angle));
    const light = (0.05 + swell * 0.2) * (1 - down * 0.65);
    const fade = pen.createRadialGradient(x, y, 0, x, y, long);
    fade.addColorStop(0, `rgba(255, 220, 165, ${light})`);
    fade.addColorStop(0.45, `rgba(255, 190, 110, ${light * 0.45})`);
    fade.addColorStop(1, "rgba(255, 170, 80, 0)");
    pen.fillStyle = fade;
    // Three nested wedges give each shaft a bright core and feathered sides.
    for (const part of [1, 0.6, 0.25]) {
      pen.beginPath();
      pen.moveTo(x, y);
      pen.arc(x, y, long, angle - spread * part, angle + spread * part);
      pen.fill();
    }
  }
  return small;
}

/** How far the wind has carried something: it gusts and eases, and never blows backwards. */
const blown = (time: number, speed: number) => speed * (time + Math.sin(time * 0.43) * 1.3 + Math.sin(time * 0.19 + 2) * 2);

/** Puts `travelled` back onto a loop a little wider than the picture, so nothing pops in at the edge. */
const wrap = (travelled: number, width: number, margin: number) => (travelled % (width + margin * 2)) - margin;

function paint(pen: CanvasRenderingContext2D, canvas: HTMLCanvasElement, seconds: number) {
  const time = seconds * 0.6;
  const width = canvas.clientWidth;
  const height = canvas.clientHeight;
  const sun = spot(canvas, 0.682, 0.461);
  pen.globalCompositeOperation = "lighter";
  pen.imageSmoothingQuality = "high";
  pen.drawImage(rays(width, height, sun.x, sun.y, time), 0, 0, width, height);

  // Haze rolling along the ridge, lit warmer the nearer it is to the sun.
  for (let i = 0; i < 9; i++) {
    const wide = width * (0.18 + scatter(i + 20) * 0.22);
    const x = wrap(scatter(i) * width * 2 + blown(time, 9 + scatter(i + 40) * 16), width, wide);
    const y = height * (0.55 + scatter(i + 60) * 0.14) + Math.sin(time * 0.21 + i) * 8;
    const near = 1 - Math.min(1, Math.abs(x - sun.x) / (width * 0.6));
    pen.save();
    pen.translate(x, y);
    pen.scale(1, 0.14 + scatter(i + 70) * 0.08);
    const puff = pen.createRadialGradient(0, 0, 0, 0, 0, wide);
    puff.addColorStop(0, `rgba(255, 196, 130, ${0.035 + near * 0.06})`);
    puff.addColorStop(1, "rgba(255, 196, 130, 0)");
    pen.fillStyle = puff;
    pen.fillRect(-wide, -wide, wide * 2, wide * 2);
    pen.restore();
  }

  // Dust on the wind: each speck drawn as the short path it has just taken, so gusts stretch it.
  pen.lineCap = "round";
  for (let i = 0; i < 140; i++) {
    const near = scatter(i + 5) ** 2;
    const at = (t: number) => ({
      x: wrap(scatter(i + 100) * width * 2 + blown(t, 10 + near * 55), width, 30),
      y: scatter(i + 200) * height + Math.sin(t * (0.3 + near) + i) * 14 + Math.sin(t * 0.9 + i * 3) * 5,
    });
    const now = at(time);
    const before = at(time - 0.09);
    if (before.x > now.x) continue; // just wrapped round
    // Motes only catch the light near the sun.
    const lit = 1 - Math.min(1, Math.hypot(now.x - sun.x, now.y - sun.y) / (width * 0.55));
    pen.strokeStyle = "#ffe2b0";
    pen.globalAlpha = (0.05 + lit * 0.6) * (0.55 + 0.45 * Math.sin(time * (0.7 + near) + i));
    pen.lineWidth = 0.8 + near * 2.4;
    pen.beginPath();
    pen.moveTo(before.x, before.y);
    pen.lineTo(now.x + 0.1, now.y);
    pen.stroke();
  }
  pen.globalAlpha = 1;
  pen.globalCompositeOperation = "source-over";
}

/** Sun rays, wind and drifting dust over the Film section's picture. */
export function FilmLight() {
  const canvas = useRef<HTMLCanvasElement>(null);
  useScene(canvas, paint);
  return <canvas ref={canvas} className="scene scene-faint" aria-hidden="true" />;
}
