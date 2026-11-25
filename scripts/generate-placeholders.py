"""Generates the placeholder backdrops, wordmark and favicon (needs Pillow + numpy).

    python3 scripts/generate-placeholders.py

Replace the output with real photography, keeping the file names (or edit src/lib/content.ts).
"""

from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "public" / "assets"
DESKTOP = (2560, 1600)
MOBILE = (1200, 2000)

AMBER = (226, 150, 40)
GOLD = (245, 190, 70)
TEAL = (58, 150, 168)
BLUE = (70, 96, 190)
ROSE = (190, 72, 120)
WHITE = (255, 238, 220)


def canvas(w, h, top, bottom):
    y = np.linspace(0, 1, h)[:, None, None]
    img = np.array(top, float) * (1 - y) + np.array(bottom, float) * y
    return np.repeat(img, w, axis=1)


def grid(w, h):
    return np.meshgrid(np.arange(w, dtype=float), np.arange(h, dtype=float))


def add(img, mask, colour, strength=1.0):
    """Screen-blend a coloured light described by a 0..1 mask."""
    light = np.clip(mask * strength, 0, 1)[..., None] * (np.array(colour, float) / 255)
    return 255 - (255 - img) * (1 - light)


def glow(img, cx, cy, rx, ry, colour, strength):
    h, w = img.shape[:2]
    x, y = grid(w, h)
    d = ((x - cx * w) / (rx * w)) ** 2 + ((y - cy * h) / (ry * w)) ** 2
    return add(img, np.exp(-d), colour, strength)


def beam(img, ox, oy, angle, spread, colour, strength):
    h, w = img.shape[:2]
    x, y = grid(w, h)
    dx, dy = x - ox * w, y - oy * h
    a = np.arctan2(dx, dy) - np.radians(angle)
    dist = np.hypot(dx, dy) / np.hypot(w, h)
    return add(img, np.exp(-((a / np.radians(spread)) ** 2)) * np.exp(-dist * 1.5), colour, strength)


def disc(img, cx, cy, r, colour, strength, soft=3.0):
    h, w = img.shape[:2]
    x, y = grid(w, h)
    d = np.hypot(x - cx * w, y - cy * h)
    return add(img, np.clip((r * w - d) / soft + 0.5, 0, 1), colour, strength)


def ring(img, cx, cy, r, width, colour, strength):
    h, w = img.shape[:2]
    x, y = grid(w, h)
    d = np.hypot(x - cx * w, y - cy * h)
    return add(img, np.exp(-(((d - r * w) / (width * w)) ** 2)), colour, strength)


def bokeh(img, seed, n, colours, rmin, rmax, strength, band=(0.1, 0.9)):
    rng = np.random.default_rng(seed)
    for _ in range(n):
        img = disc(img, rng.uniform(0, 1), rng.uniform(*band), rng.uniform(rmin, rmax),
                   colours[rng.integers(len(colours))], rng.uniform(0.3, 1) * strength, soft=6)
    return img


def finish(img, seed=7):
    h, w = img.shape[:2]
    x, y = grid(w, h)
    vignette = 1 - 0.45 * (((x / w - 0.5) ** 2 + (y / h - 0.5) ** 2) * 2) ** 1.2
    img = img * np.clip(vignette, 0.4, 1)[..., None]
    img = img + np.random.default_rng(seed).normal(0, 4.2, (h, w))[..., None]
    return Image.fromarray(np.clip(img, 0, 255).astype(np.uint8))


# ---- scenes ----------------------------------------------------------------


def stage(w, h):
    img = canvas(w, h, (10, 12, 20), (16, 12, 14))
    for ox, ang, col, s in [(0.18, 18, BLUE, 0.75), (0.5, -4, WHITE, 0.5), (0.82, -22, AMBER, 0.85)]:
        img = beam(img, ox, -0.08, ang, 7, col, s)
    img = glow(img, 0.55, 0.86, 0.5, 0.07, AMBER, 0.55)
    return bokeh(img, 3, 26, [GOLD, AMBER, BLUE], 0.002, 0.007, 0.5, (0.05, 0.4))


def film(w, h):
    img = canvas(w, h, (14, 22, 36), (12, 10, 12))
    img = glow(img, 0.68, 0.46, 0.4, 0.14, AMBER, 0.8)
    img = glow(img, 0.68, 0.46, 0.09, 0.07, WHITE, 0.9)
    img = glow(img, 0.5, 0.46, 0.9, 0.0035, TEAL, 0.9)  # anamorphic streak
    h_, w_ = img.shape[:2]
    x, y = grid(w_, h_)
    ridge = h_ * (0.64 + 0.035 * np.sin(x / w_ * 9) + 0.015 * np.sin(x / w_ * 27))
    img = np.where((y > ridge)[..., None], img * 0.28, img)
    return img


def sound(w, h):
    img = canvas(w, h, (16, 11, 22), (10, 10, 16))
    img = glow(img, 0.66, 0.4, 0.34, 0.3, ROSE, 0.5)
    for i in range(1, 9):
        img = ring(img, 0.66, 0.4, 0.045 * i, 0.0016, GOLD if i % 2 else ROSE, 0.85 - i * 0.08)
    h_, w_ = img.shape[:2]
    draw = Image.fromarray(np.zeros((h_, w_), np.uint8))
    d = ImageDraw.Draw(draw)
    rng = np.random.default_rng(11)
    step = max(w_ // 150, 8)
    for i, bx in enumerate(range(0, w_, step)):
        amp = (0.015 + 0.09 * abs(np.sin(i * 0.11) * np.sin(i * 0.037))) * h_ * rng.uniform(0.5, 1.2)
        d.rounded_rectangle([bx, h_ * 0.62 - amp, bx + step * 0.42, h_ * 0.62 + amp], radius=step // 4, fill=255)
    return add(img, np.asarray(draw, float) / 255, AMBER, 0.55)


def stills(w, h):
    img = canvas(w, h, (150, 132, 118), (74, 62, 58))
    img = glow(img, 0.74, 0.3, 0.3, 0.28, WHITE, 0.8)
    img = glow(img, 0.1, 0.8, 0.45, 0.4, TEAL, 0.35)
    img = disc(img, 0.62, 0.47, 0.115, WHITE, 0.55, soft=40)
    img = ring(img, 0.62, 0.47, 0.17, 0.0012, WHITE, 0.6)
    return img * 0.82


def process(w, h):
    img = canvas(w, h, (10, 18, 24), (18, 12, 12))
    img = glow(img, 0.3, 0.45, 0.4, 0.3, TEAL, 0.45)
    img = glow(img, 0.8, 0.6, 0.35, 0.25, AMBER, 0.45)
    return bokeh(img, 19, 90, [GOLD, AMBER, TEAL, WHITE], 0.006, 0.045, 0.3)


def floor(w, h):
    img = canvas(w, h, (20, 18, 22), (30, 22, 20))
    img = beam(img, 0.9, -0.1, -34, 9, GOLD, 0.8)
    img = beam(img, 0.82, -0.1, -34, 2.5, WHITE, 0.45)
    return glow(img, 0.38, 0.84, 0.34, 0.08, GOLD, 0.6)


def studio(w, h):
    img = canvas(w, h, (34, 40, 58), (22, 16, 18))
    img = glow(img, 0.5, 0.52, 0.75, 0.12, AMBER, 0.75)
    for i in range(7):
        img = beam(img, 0.08 + i * 0.14, -0.05, 0, 2.2, WHITE if i % 2 else GOLD, 0.35)
    return bokeh(img, 5, 40, [GOLD, WHITE], 0.002, 0.006, 0.7, (0.5, 0.65))


SCENES = {
    "hero": stage,
    "film": film,
    "sound": sound,
    "stills": stills,
    "process": process,
    "contact": floor,
    "enquire": stage,
    "studio": studio,
}


def wordmark():
    """Dark-on-transparent; the CSS inverts it over dark media. Set in the display face."""
    font = ImageFont.truetype(str(ROOT / "src" / "fonts" / "typograph-pro-semibold.ttf"), 400)
    text, tracking = "iMAGiNEREEL STUDiOS", 30
    width = int(sum(font.getlength(c) for c in text) + tracking * (len(text) - 1))
    top, bottom = font.getbbox(text)[1], font.getbbox(text)[3]
    word = Image.new("RGBA", (width, bottom - top), (0, 0, 0, 0))
    draw, x = ImageDraw.Draw(word), 0.0
    for char in text:
        draw.text((x, -top), char, font=font, fill=(0, 0, 0, 255))
        x += font.getlength(char) + tracking
    scale = min(1600 / word.width, 162 / word.height)
    word = word.resize((round(word.width * scale), round(word.height * scale)), Image.LANCZOS)
    mark = Image.new("RGBA", (1600, 162), (0, 0, 0, 0))
    mark.paste(word, ((1600 - word.width) // 2, (162 - word.height) // 2))
    mark.save(OUT / "wordmark.png", optimize=True)


def favicon():
    """The studio's bulb mark, cropped from its flyer. Replace with the original logo file."""
    mark = Image.open(OUT / "event" / "logo-mark.png").convert("RGB").resize((256, 256), Image.LANCZOS)
    mark.save(OUT / "favicon.png")
    mark.convert("RGBA").save(ROOT / "src" / "app" / "favicon.ico", sizes=[(16, 16), (32, 32), (48, 48)])


def main():
    (OUT / "mobile").mkdir(parents=True, exist_ok=True)
    for name, scene in SCENES.items():
        for folder, (w, h) in [(OUT, DESKTOP), (OUT / "mobile", MOBILE)]:
            finish(scene(w, h)).save(folder / f"{name}.jpg", quality=80, optimize=True, progressive=True)
        print("rendered", name)
    wordmark()
    favicon()


if __name__ == "__main__":
    main()
