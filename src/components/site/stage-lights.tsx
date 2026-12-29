"use client";

import { useRef } from "react";
import { drawBeam } from "./beam";
import { scatter, useScene } from "./use-scene";

/** A few lamps along the top, each slowly swinging from where it hangs and brightening in turn. */
function beams(pen: CanvasRenderingContext2D, width: number, height: number, time: number) {
  // Fewer lamps on a narrow screen, so they stay apart.
  const count = width < 800 ? 2 : 4;
  for (let i = 0; i < count; i++) {
    drawBeam(pen, {
      x: ((i + 0.5) / count) * width,
      y: -4,
      angle: Math.sin(time * (0.14 + scatter(i) * 0.1) + i * 1.8) * 0.022,
      long: height * 1.15,
      wide: Math.max(width * 0.028, 18) * 2.2,
      rgb: i % 2 ? [226, 222, 220] : [240, 196, 92],
      light: 0.3 + 0.1 * ((Math.sin(time * (0.25 + scatter(i + 4) * 0.2) + i * 2.4) + 1) / 2),
    });
  }
}

function paint(pen: CanvasRenderingContext2D, canvas: HTMLCanvasElement, time: number) {
  const width = canvas.clientWidth;
  const height = canvas.clientHeight;
  const sky = pen.createLinearGradient(0, 0, 0, height);
  for (const [at, colour] of [
    [0, "#161b29"],
    [0.24, "#2b272f"],
    [0.52, "#a8773c"],
    [0.64, "#72522c"],
    [0.77, "#231b19"],
    [1, "#110e10"],
  ] as const)
    sky.addColorStop(at, colour);
  pen.fillStyle = sky;
  pen.fillRect(0, 0, width, height);
  pen.globalCompositeOperation = "lighter";
  beams(pen, width, height, time);

  // The band of small lights: each drifts sideways, bobs and twinkles.
  const count = width < 800 ? 28 : 55;
  for (let i = 0; i < count; i++) {
    const near = scatter(i + 3) ** 1.6;
    const loop = width + 40;
    const x = ((scatter(i + 100) * loop + time * (2 + near * 6)) % loop) - 20;
    const y = height * (0.52 + scatter(i + 200) * 0.13) + Math.sin(time * (0.25 + scatter(i + 30) * 0.5) + i * 2) * 4;
    const twinkle = (Math.sin(time * (0.4 + scatter(i + 50) * 0.6) + i * 1.9) + 1) / 2;
    const radius = 1.5 + near * 7;
    const rgb = i % 2 ? "255, 244, 226" : "250, 208, 100";
    for (const [size, alpha] of [
      [radius * 2.6, 0.06],
      [radius, 0.55],
    ]) {
      pen.fillStyle = `rgba(${rgb}, ${alpha * (0.65 + 0.35 * twinkle)})`;
      pen.beginPath();
      pen.arc(x, y, size, 0, Math.PI * 2);
      pen.fill();
    }
  }
  pen.globalCompositeOperation = "source-over";
}

/** The Hire section's moving beams and lights, drawn in place of its still picture. */
export function StageLights() {
  const canvas = useRef<HTMLCanvasElement>(null);
  useScene(canvas, paint);
  return <canvas ref={canvas} className="scene" aria-hidden="true" />;
}
