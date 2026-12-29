"use client";

import { useRef } from "react";
import { drawBeam } from "./beam";
import { scatter, useScene } from "./use-scene";

/** A lamp beam from the top of the picture to a point on the floor. */
function beam(
  pen: CanvasRenderingContext2D,
  from: [number, number],
  to: [number, number],
  wide: number,
  rgb: [number, number, number],
  light: number,
) {
  const across = to[0] - from[0];
  const down = to[1] - from[1];
  const long = Math.hypot(across, down) * 1.2;
  drawBeam(pen, { x: from[0], y: from[1], angle: Math.atan2(-across, down), long, wide: wide * 1.8, rgb, light });
}

function paint(pen: CanvasRenderingContext2D, canvas: HTMLCanvasElement, time: number) {
  const width = canvas.clientWidth;
  const height = canvas.clientHeight;
  // One very slow swing, shared by the beams and the pool of light they make.
  const drift = Math.sin(time * 0.11) * 0.025 + Math.sin(time * 0.047 + 1) * 0.012;
  const breathe = 1 + Math.sin(time * 0.23) * 0.07;

  const dark = pen.createLinearGradient(0, 0, 0, height);
  dark.addColorStop(0, "#0f0d11");
  dark.addColorStop(0.65, "#1d1516");
  dark.addColorStop(1, "#171011");
  pen.fillStyle = dark;
  pen.fillRect(0, 0, width, height);

  const spread = Math.max(width * 0.07, 40);
  pen.globalCompositeOperation = "lighter";
  beam(pen, [width * 0.87, -8], [width * (0.53 + drift), height * 0.83], spread * 1.5, [226, 180, 74], 0.42 * breathe);
  beam(pen, [width * 0.77, -8], [width * (0.43 + drift * 1.4), height * 0.83], spread * 0.6, [214, 206, 196], 0.34 * breathe);

  // The pool on the floor moves with the beams.
  pen.save();
  pen.translate(width * (0.48 + drift), height * 0.84);
  pen.scale(1, (height * 0.22) / (width * 0.5));
  const pool = pen.createRadialGradient(0, 0, 0, 0, 0, width * 0.5);
  pool.addColorStop(0, `rgba(196, 156, 64, ${0.55 * breathe})`);
  pool.addColorStop(0.55, `rgba(168, 128, 52, ${0.28 * breathe})`);
  pool.addColorStop(1, "rgba(168, 128, 52, 0)");
  pen.fillStyle = pool;
  pen.fillRect(-width, -width, width * 2, width * 2);
  pen.restore();

  // A few motes of dust, seen only where they cross the light.
  pen.fillStyle = "#ffe9bd";
  for (let i = 0; i < 40; i++) {
    const t = (scatter(i + 200) + time * (0.004 + scatter(i) * 0.006)) % 1;
    const x = width * (0.82 - t * (0.36 - drift) + (scatter(i + 100) - 0.5) * 0.14 * t);
    pen.globalAlpha = Math.sin(t * Math.PI) * (0.08 + scatter(i + 50) * 0.22);
    pen.beginPath();
    pen.arc(x + Math.sin(time * 0.3 + i) * 6, t * height * 0.86, 0.6 + scatter(i + 5) * 1.2, 0, Math.PI * 2);
    pen.fill();
  }
  pen.globalAlpha = 1;
  pen.globalCompositeOperation = "source-over";
}

/** The Contact section's beam of light, drawn in place of its still picture. */
export function Spotlight() {
  const canvas = useRef<HTMLCanvasElement>(null);
  useScene(canvas, paint);
  return <canvas ref={canvas} className="scene" aria-hidden="true" />;
}
