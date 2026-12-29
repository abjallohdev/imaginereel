const sprites = new Map<string, HTMLCanvasElement>();

/**
 * One lamp beam, worked out pixel by pixel so its sides fade smoothly: narrow at the top,
 * widening as it falls. Made once for each colour, then stretched and turned to fit.
 */
function sprite(rgb: [number, number, number]) {
  const key = rgb.join();
  let made = sprites.get(key);
  if (made) return made;
  made = document.createElement("canvas");
  made.width = 256;
  made.height = 512;
  const pen = made.getContext("2d")!;
  const image = pen.createImageData(made.width, made.height);
  const edge = Math.exp(-4);
  for (let y = 0; y < made.height; y++) {
    const t = y / (made.height - 1);
    const half = 0.06 + 0.94 * t;
    const down = t < 0.65 ? 1 - t * 0.35 : 0.77 * (1 - (t - 0.65) / 0.35) ** 1.5;
    for (let x = 0; x < made.width; x++) {
      const across = ((x + 0.5) / made.width) * 2 - 1;
      const side = Math.max(0, Math.exp(-4 * (across / half) ** 2) - edge) / (1 - edge);
      image.data.set([...rgb, Math.round(255 * side * down)], (y * made.width + x) * 4);
    }
  }
  pen.putImageData(image, 0, 0);
  sprites.set(key, made);
  return made;
}

/** Draws a beam hanging from (x, y), turned by `angle`, `long` pixels down and `wide` either side at its foot. */
export function drawBeam(
  pen: CanvasRenderingContext2D,
  { x, y, angle, long, wide, rgb, light }: { x: number; y: number; angle: number; long: number; wide: number; rgb: [number, number, number]; light: number },
) {
  pen.save();
  pen.translate(x, y);
  pen.rotate(angle);
  pen.globalAlpha = light;
  pen.imageSmoothingQuality = "high";
  pen.drawImage(sprite(rgb), -wide, 0, wide * 2, long);
  pen.restore();
}
