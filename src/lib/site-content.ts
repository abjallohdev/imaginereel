/**
 * What can be edited from the dashboard, with the built-in default for each field. One definition
 * drives the editor, its validation and the website's fallbacks. Length limits are there because
 * each section has to fit one screen.
 */
import { z } from "zod";
import { SOCIAL_NETWORKS } from "./social";

export type ContentField = {
  name: string;
  label: string;
  type: "text" | "textarea" | "lines" | "image" | "focus" | "url";
  default: string;
  max?: number;
  /** May be left blank on the website. */
  optional?: boolean;
  /** For "lines": how many, and whether exactly that many are needed. */
  lines?: { max: number; exact?: boolean };
  half?: boolean;
};

type Section = { label: string; hint: string; anchor: string; fields: ContentField[] };

const line = (name: string, label: string, value: string, max: number, extra: Partial<ContentField> = {}): ContentField => ({
  name,
  label,
  type: "text",
  default: value,
  max,
  ...extra,
});

const headline = (first: string, second: string) => [
  line("line1", "Headline, first line", first, 16, { half: true }),
  line("line2", "Headline, second line (bold)", second, 16, { half: true }),
];

/** The two sideways sections: just their headings; what they show comes from the studio's records. */
const rail = (eyebrow: string, first: string, second: string): ContentField[] => [
  line("eyebrow", "Small line above the headline (wide screens)", eyebrow, 32, { optional: true }),
  ...headline(first, second),
];

const picture = (file: string, alt: string): ContentField[] => [
  { name: "image", label: "Background image", type: "image", default: `/assets/${file}` },
  line("alt", "Describe the image (for screen readers)", alt, 120, { optional: true, half: true }),
  { name: "focus", label: "Keep in view on phones", type: "focus", default: "center", half: true },
];

const chapter = (
  file: string,
  alt: string,
  eyebrow: string,
  first: string,
  second: string,
  lede: string,
): ContentField[] => [
  line("eyebrow", "Small line above the headline", eyebrow, 32, { optional: true }),
  ...headline(first, second),
  { name: "lede", label: "Paragraph", type: "textarea", default: lede, max: 180 },
  ...picture(file, alt),
];

export const SECTIONS = {
  hero: {
    label: "Opening screen",
    hint: "The first thing visitors see",
    anchor: "",
    fields: [
      line("eyebrow", "Small line above the headline", "Sierra Leone · Creative studio", 32, { optional: true }),
      ...headline("Imagine it.", "Reel it."),
      line("intro1", "Intro, first line", "Film, audio, photography and content.", 44),
      line("intro2", "Intro, second line", "We make it, or you hire the space.", 44, { optional: true }),
      ...picture("hero.jpg", "Stage lights falling through haze"),
    ],
  },
  enquiry: {
    label: "Sign-up card background",
    hint: "Behind the sign-up card on phones",
    anchor: "enquire",
    fields: picture("enquire.jpg", ""),
  },
  film: {
    label: "Film & video",
    hint: "Service section",
    anchor: "film",
    fields: chapter(
      "film.jpg",
      "Anamorphic flare over a ridge line at dusk",
      "Motion pictures",
      "Frames that",
      "hold a room.",
      "Film and television, documentaries, brand films and music videos, from the first idea through shoot and edit to the finished cut.",
    ),
  },
  sound: {
    label: "Audio & podcasts",
    hint: "Service section",
    anchor: "sound",
    fields: chapter(
      "sound.jpg",
      "Concentric rings of light above an audio waveform",
      "Heard, not just seen",
      "Sound with",
      "intent.",
      "Podcasts, voice, music and sound for picture, recorded and finished so your story sounds as good as it looks.",
    ),
  },
  stills: {
    label: "Photo & content",
    hint: "Service section",
    anchor: "stills",
    fields: chapter(
      "stills.jpg",
      "Softly lit studio backdrop with a single key light",
      "Still, and deliberate",
      "One frame.",
      "One idea.",
      "Photography, digital media and content creation, so a campaign looks like one idea everywhere it appears.",
    ),
  },
  work: {
    label: "Our work",
    hint: "Heading above your portfolio",
    anchor: "work",
    fields: rail("Shown with permission", "Selected", "work."),
  },
  process: {
    label: "The process",
    hint: "How you work, in four steps",
    anchor: "process",
    fields: [
      ...chapter(
        "process.jpg",
        "Out-of-focus set lights",
        "From brief to release",
        "One team,",
        "start to finish.",
        "We shape the idea with you, capture it, finish it and deliver it ready for the screens it has to live on.",
      ),
      { name: "steps", label: "The four steps (one per line)", type: "lines", default: "Develop\nCapture\nFinish\nDeliver", max: 12, lines: { max: 4, exact: true } },
    ],
  },
  services: {
    label: "Services & pricing",
    hint: "Heading above your services",
    anchor: "services",
    fields: rail("What we do", "Services &", "pricing."),
  },
  hire: {
    label: "Space hire",
    hint: "Renting out the studio",
    anchor: "hire",
    fields: [
      line("eyebrow", "Small line above the headline", "Rent the space", 32, { optional: true }),
      ...headline("Your project,", "our space."),
      {
        name: "lede",
        label: "Paragraph",
        type: "textarea",
        default: "Companies, organisations and independent professionals can rent the studio. Bring your own team, or ask about ours.",
        max: 140,
      },
      {
        name: "uses",
        label: "What it can be used for (one per line)",
        type: "lines",
        default: "Film & video shoots\nPhotography sessions\nPodcast & audio recording\nRehearsals & workshops",
        max: 32,
        lines: { max: 4 },
      },
      ...picture("studio.jpg", "Warm light across a studio floor"),
    ],
  },
  contact: {
    label: "Contact",
    hint: "Contact section and details used across the site",
    anchor: "contact",
    fields: [
      // The contact column is narrow: shorter than the other headlines.
      ...headline("Start a", "project.").map((f) => ({ ...f, max: 11 })),
      line("phone", "Phone", "+232 75 077627", 24, { half: true }),
      line("email", "Email", "info@imaginereelstudios.com", 80, { half: true }),
      line("location", "Address or location", "Sierra Leone", 60),
      ...picture("contact.jpg", "A single beam of warm light on a studio floor"),
    ],
  },
  social: {
    label: "Social links",
    hint: "Shown at the foot of the website. Leave one empty to hide it",
    anchor: "contact",
    fields: SOCIAL_NETWORKS.map(([name, label]): ContentField => ({
      name,
      label: `${label} address`,
      type: "url",
      default: "",
      max: 200,
      optional: true,
    })),
  },
} satisfies Record<string, Section>;

export type SectionKey = keyof typeof SECTIONS;
export const SECTION_KEYS = Object.keys(SECTIONS) as SectionKey[];
export const isSectionKey = (value: unknown): value is SectionKey =>
  typeof value === "string" && Object.hasOwn(SECTIONS, value);
export const section = (key: SectionKey): Section => SECTIONS[key];

export type SectionValues = Record<string, string>;
export type SiteContent = Record<SectionKey, SectionValues>;

export const toLines = (value: string) =>
  value
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean);

/** Bundled files, https, or a local Supabase during development. */
const IMAGE = /^$|^\/assets\/[\w./-]+$|^https:\/\/\S+$|^http:\/\/(127\.0\.0\.1|localhost)[:/]\S+$/;

export function sectionSchema(key: SectionKey) {
  const shape = Object.fromEntries(
    section(key).fields.map((f) => [
      f.name,
      z
        .string()
        .trim()
        .superRefine((v, ctx) => {
          const fail = (message: string) => ctx.addIssue({ code: "custom", message });
          if (f.type === "image") {
            if (v.length > 500 || !IMAGE.test(v)) fail("Not a valid image address");
          } else if (f.type === "url") {
            if (v && (v.length > f.max! || !/^https:\/\/[^\s"'<>]+\.[^\s"'<>]+$/.test(v))) {
              fail("Enter the full address, starting https://");
            }
          } else if (f.type === "focus") {
            if (!["left", "center", "right"].includes(v)) fail("Choose from the list");
          } else if (f.type === "lines") {
            const items = toLines(v);
            const { max, exact } = f.lines!;
            if (exact ? items.length !== max : items.length < 1 || items.length > max) {
              fail(exact ? `Exactly ${max} lines` : `Between 1 and ${max} lines`);
            } else if (items.some((l) => l.length > f.max!)) fail(`Keep each line under ${f.max} characters`);
          } else {
            if (!v && !f.optional) fail("This is needed");
            if (v.length > f.max!) fail(`Keep this under ${f.max} characters, so it fits the screen`);
            if (f.name === "email" && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)) fail("Enter a valid email");
            if (f.name === "phone" && !/^[+\d][\d\s()+-]{5,}$/.test(v)) fail("Enter a valid phone number");
          }
        }),
    ]),
  );
  return z.object(shape);
}

/** Saved values over the defaults. A removed image falls back to the built-in one. */
export function resolveSection(key: SectionKey, saved: unknown = {}): SectionValues {
  const data = (saved && typeof saved === "object" ? saved : {}) as Record<string, unknown>;
  return Object.fromEntries(
    section(key).fields.map((f) => {
      const v = data[f.name];
      const usable = typeof v === "string" && (v !== "" || (f.optional && f.type !== "image"));
      return [f.name, usable ? (v as string) : f.default];
    }),
  );
}

export const defaultContent = () =>
  Object.fromEntries(SECTION_KEYS.map((k) => [k, resolveSection(k)])) as SiteContent;

/** Built-in art has a separate portrait crop for phones; uploads are one file for both. */
export function imageSet(src: string) {
  const builtIn = /^\/assets\/[\w-]+\.jpg$/.test(src);
  const mobile = builtIn ? src.replace("/assets/", "/assets/mobile/") : src;
  return {
    src,
    mobile,
    srcSet: builtIn ? `${mobile} 1200w, ${src} 2560w` : undefined,
  };
}

export const telHref = (phone: string) => `tel:${phone.replace(/[^+\d]/g, "")}`;
