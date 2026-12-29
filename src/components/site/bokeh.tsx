"use client";

import { useRef } from "react";
import { scatter, useScene } from "./use-scene";

const TINTS = ["226, 184, 106", "104, 176, 190", "214, 214, 208"];

function glow(pen: CanvasRenderingContext2D, width: number, height: number, x: number, y: number, reach: number, rgb: string) {
  const fill = pen.createRadialGradient(x, y, 0, x, y, reach);
  fill.addColorStop(0, `rgba(${rgb}, 1)`);
  fill.addColorStop(1, `rgba(${rgb}, 0)`);
  pen.fillStyle = fill;
  pen.fillRect(0, 0, width, height);
}

function paint(pen: CanvasRenderingContext2D, canvas: HTMLCanvasElement, time: number) {
  const width = canvas.clientWidth;
  const height = canvas.clientHeight;
  const long = Math.max(width, height);
  pen.fillStyle = "#141f23";
  pen.fillRect(0, 0, width, height);
  glow(pen, width, height, width * 0.27, height * 0.4, long * 0.55, "46, 86, 95");
  glow(pen, width, height, width * 0.8, height * 0.64, long * 0.5, "128, 90, 46");

  const count = width < 800 ? 55 : 95;
  const unit = Math.min(1, long / 1280);
  for (let i = 0; i < count; i++) {
    const near = scatter(i + 3);
    const radius = (7 + near ** 1.5 * 52) * unit * (1 + Math.sin(time * (0.5 + scatter(i + 9)) + i) * 0.025);
    // Each one rises at its own pace, sways, and comes back in from below.
    const loop = height + 140;
    const y = loop - 70 - ((scatter(i + 200) * loop + time * (3 + near * 8)) % loop);
    const x = scatter(i + 100) * width + Math.sin(time * (0.1 + scatter(i + 30) * 0.12) + i * 2) * (6 + near * 10);
    const breathe = (Math.sin(time * (0.2 + scatter(i + 50) * 0.3) + i * 1.9) + 1) / 2;
    pen.fillStyle = `rgba(${TINTS[i % TINTS.length]}, ${0.06 + scatter(i + 70) * 0.11 + breathe * 0.05})`;
    pen.beginPath();
    pen.arc(x, y, radius, 0, Math.PI * 2);
    pen.fill();
  }

  const vignette = pen.createRadialGradient(width / 2, height / 2, long * 0.25, width / 2, height / 2, long * 0.7);
  vignette.addColorStop(0, "rgba(8, 10, 14, 0)");
  vignette.addColorStop(1, "rgba(8, 10, 14, 0.7)");
  pen.fillStyle = vignette;
  pen.fillRect(0, 0, width, height);
}

/** The Process section's floating points of light, drawn in place of its still picture. */
export function Bokeh() {
  const canvas = useRef<HTMLCanvasElement>(null);
  useScene(canvas, paint);
  return <canvas ref={canvas} className="scene" aria-hidden="true" />;
}
