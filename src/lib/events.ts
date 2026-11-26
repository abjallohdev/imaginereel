/** Event shape, formatting and validation shared by the website and the dashboard. */
import { z } from "zod";

export type SiteEvent = {
  id: string;
  series: string;
  name: string;
  edition: string;
  tagline: string;
  summary: string;
  venue: string;
  entry: string;
  welcome: string;
  extras: string;
  audience: string;
  startsAt: string;
  endsAt: string;
  presentations: { label: string; time: string }[];
  creators: string[];
  activities: string[];
  flyerUrl: string;
  portraitUrl: string;
  published: boolean;
  popupEnabled: boolean;
  popupUntil: string | null;
};

export type EventRow = {
  id: string;
  series: string;
  name: string;
  edition: string;
  tagline: string;
  summary: string;
  venue: string;
  entry: string;
  welcome: string;
  extras: string;
  audience: string;
  starts_at: string;
  ends_at: string;
  presentations: { label: string; time: string }[];
  creators: string[];
  activities: string[];
  flyer_url: string;
  portrait_url: string;
  published: boolean;
  popup_enabled: boolean;
  popup_until: string | null;
};

export const fromRow = ({
  starts_at,
  ends_at,
  flyer_url,
  portrait_url,
  popup_enabled,
  popup_until,
  ...row
}: EventRow): SiteEvent => ({
  ...row,
  startsAt: starts_at,
  endsAt: ends_at,
  flyerUrl: flyer_url,
  portraitUrl: portrait_url,
  popupEnabled: popup_enabled,
  popupUntil: popup_until,
});

export const eventTitle = (e: Pick<SiteEvent, "name" | "edition">) =>
  [e.name, e.edition].filter(Boolean).join(" ");

/** Sierra Leone keeps GMT, so UTC is the local time. */
const format = (iso: string, options: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat("en-GB", { ...options, timeZone: "UTC" }).format(new Date(iso));

export const longDate = (iso: string) =>
  format(iso, { weekday: "long", day: "numeric", month: "long", year: "numeric" });
export const shortDate = (iso: string) => format(iso, { day: "numeric", month: "long" });

export const popupEndsAt = (e: Pick<SiteEvent, "popupUntil" | "endsAt">) => e.popupUntil ?? e.endsAt;

/* ---------- the dashboard form ---------- */

const text = (max: number) => z.string().trim().max(max, `Keep this under ${max} characters`);
const required = (max: number) => text(max).min(1, "This is needed");

/** One item per line. */
export const toLines = (value: string) =>
  value
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean);

const list = z
  .string()
  .refine((v) => toLines(v).length <= 6, "Six lines at most, so it fits one screen")
  .refine((v) => toLines(v).every((l) => l.length <= 40), "Keep each line under 40 characters");

/** `datetime-local` value, read as GMT. */
const when = z.string().regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/, "Pick a date and time");

/** Bundled files, https, or a local Supabase during development. */
const imageUrl = z
  .string()
  .max(500)
  .regex(/^$|^\/assets\/[\w./-]+$|^https:\/\/\S+$|^http:\/\/(127\.0\.0\.1|localhost)[:/]\S+$/, "Not a valid image address");

export const eventSchema = z
  .object({
    series: text(60),
    name: required(24),
    edition: text(8),
    tagline: text(70),
    summary: required(220),
    venue: required(80),
    entry: text(20),
    welcome: text(120),
    extras: text(120),
    audience: required(20),
    startsAt: when,
    endsAt: when,
    presentations: z
      .array(z.object({ label: required(24), time: required(24) }))
      .max(3, "Three at most"),
    creators: list,
    activities: list,
    flyerUrl: imageUrl,
    portraitUrl: imageUrl,
    published: z.boolean(),
    popupEnabled: z.boolean(),
    popupUntil: z.union([z.literal(""), when]),
  })
  .superRefine((v, ctx) => {
    if (v.startsAt && v.endsAt && v.endsAt <= v.startsAt) {
      ctx.addIssue({ code: "custom", path: ["endsAt"], message: "Must be after the start" });
    }
    if (v.popupEnabled && !v.flyerUrl) {
      ctx.addIssue({ code: "custom", path: ["flyerUrl"], message: "The pop-up needs a flyer" });
    }
  });

export type EventValues = z.infer<typeof eventSchema>;

export const toLocalInput = (iso: string | null) => (iso ? new Date(iso).toISOString().slice(0, 16) : "");
const fromLocalInput = (value: string) => `${value}:00.000Z`;

export const emptyEvent: EventValues = {
  series: "",
  name: "",
  edition: "",
  tagline: "",
  summary: "",
  venue: "",
  entry: "Free entry",
  welcome: "",
  extras: "",
  audience: "creators",
  startsAt: "",
  endsAt: "",
  presentations: [],
  creators: "",
  activities: "",
  flyerUrl: "",
  portraitUrl: "",
  published: false,
  popupEnabled: false,
  popupUntil: "",
};

export const toValues = (e: SiteEvent): EventValues => ({
  series: e.series,
  name: e.name,
  edition: e.edition,
  tagline: e.tagline,
  summary: e.summary,
  venue: e.venue,
  entry: e.entry,
  welcome: e.welcome,
  extras: e.extras,
  audience: e.audience,
  startsAt: toLocalInput(e.startsAt),
  endsAt: toLocalInput(e.endsAt),
  presentations: e.presentations,
  creators: e.creators.join("\n"),
  activities: e.activities.join("\n"),
  flyerUrl: e.flyerUrl,
  portraitUrl: e.portraitUrl,
  published: e.published,
  popupEnabled: e.popupEnabled,
  popupUntil: toLocalInput(e.popupUntil),
});

export const toRow = ({
  startsAt,
  endsAt,
  creators,
  activities,
  flyerUrl,
  portraitUrl,
  popupEnabled,
  popupUntil,
  ...v
}: EventValues): Omit<EventRow, "id"> => ({
  ...v,
  starts_at: fromLocalInput(startsAt),
  ends_at: fromLocalInput(endsAt),
  creators: toLines(creators),
  activities: toLines(activities),
  flyer_url: flyerUrl,
  portrait_url: portraitUrl,
  popup_enabled: popupEnabled,
  popup_until: popupUntil ? fromLocalInput(popupUntil) : null,
});

/* ---------- used until the events table exists ---------- */

export const FALLBACK_EVENT: SiteEvent = {
  id: "fallback",
  series: "ImagineFest for Creators",
  name: "Frontier",
  edition: "1.0",
  tagline: "The creative industry connect",
  summary: "A public showcase, networking and activation event for Sierra Leone’s creative economy.",
  venue: "Bintumani Conference Hall, Aberdeen",
  entry: "Free entry",
  welcome: "Free entry. Families, schools and children welcome.",
  extras: "Free photoshoot, and lots of free prizes to be won.",
  audience: "creators",
  startsAt: "2026-12-30T14:00:00+00:00",
  endsAt: "2026-12-30T18:00:00+00:00",
  presentations: [
    { label: "Presentation 1", time: "2:00 – 3:00 PM" },
    { label: "Presentation 2", time: "5:00 – 6:00 PM" },
  ],
  creators: ["Film & Television", "Documentaries", "Podcasts", "Photography", "Digital Media & Content Creation"],
  activities: ["Creative networking", "Live showcase", "Tech & brand activation", "Cross-industry collaboration"],
  flyerUrl: "/assets/event/frontier-flyer.webp",
  portraitUrl: "/assets/event/frontier-portrait.jpg",
  published: true,
  popupEnabled: true,
  popupUntil: null,
};
