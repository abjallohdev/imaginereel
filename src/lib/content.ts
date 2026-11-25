/**
 * Every piece of site copy lives here. Event and contact details come from the studio's
 * Frontier 1.0 flyer; descriptive copy is a draft for the studio to approve.
 */
export const SITE = {
  name: "iMAGiNEREEL STUDiOS",
  shortName: "iMAGiNEREEL",
  origin: process.env.NEXT_PUBLIC_SITE_ORIGIN ?? "https://www.imaginereel.com",
  description:
    "iMAGiNEREEL STUDiOS — film, audio, photography and creative content in Sierra Leone, with space for hire. Home of Frontier 1.0.",
  email: "info@imaginereelstudios.com",
  location: "Sierra Leone",
  year: 2026,
} as const;

/** The flyer prints "+232 (0075077627)"; read here as +232 75 077627. */
export const CONTACTS = [{ name: "Call us", display: "+232 75 077627", tel: "+23275077627" }] as const;

/** Booking link (Calendly). Unset = "Book a call" jumps to the contact form instead. */
export const CALENDLY_URL = process.env.NEXT_PUBLIC_CALENDLY_URL ?? "";

export const NAV_LINKS = [
  { href: "#frontier", label: "Frontier 1.0" },
  { href: "#film", label: "Film" },
  { href: "#sound", label: "Sound" },
  { href: "#stills", label: "Stills" },
  { href: "#process", label: "Process" },
  { href: "#hire", label: "Hire" },
  { href: "#contact", label: "Contact" },
] as const;

export const HERO = {
  eyebrow: "Sierra Leone · Creative studio",
  heading: ["Imagine it.", "Reel it."] as [string, string],
  intro: ["Film, audio, photography and content.", "We make it, or you hire the space."],
  cta: "Frontier 1.0 · 30 December",
};

export const EVENT_TYPE = "Frontier 1.0 event";

/** Remove the two event chapters (and this nav link) once the day has passed. */
export const EVENT = {
  series: "ImagineFest for Creators",
  name: "Frontier",
  edition: "1.0",
  tagline: "The creative industry connect",
  summary:
    "A public showcase, networking and activation event for Sierra Leone’s creative economy.",
  date: "Wednesday, 30 December 2026",
  startsAt: "2026-12-30T14:00:00+00:00",
  endsAt: "2026-12-30T18:00:00+00:00",
  venue: "Bintumani Conference Hall, Aberdeen",
  presentations: [
    ["Presentation 1", "2:00 – 3:00 PM"],
    ["Presentation 2", "5:00 – 6:00 PM"],
  ],
  welcome: "Free entry. Families, schools and children welcome.",
  creators: [
    "Film & Television",
    "Documentaries",
    "Podcasts",
    "Photography",
    "Digital Media & Content Creation",
  ],
  activities: [
    "Creative networking",
    "Live showcase",
    "Tech & brand activation",
    "Cross-industry collaboration",
  ],
  extras: "Free photoshoot, and lots of free prizes to be won.",
  flyer: "/assets/event/frontier-flyer.webp",
  portrait: "/assets/event/frontier-portrait.jpg",
} as const;

export type Discipline = {
  id: string;
  plate: { num: string; title: string };
  image: { file: string; alt: string };
  eyebrow: string;
  heading: [string, string];
  lede: string;
  figsEyebrow?: string;
  figs?: { value: string; label: string }[];
};

export const DISCIPLINES: Discipline[] = [
  {
    id: "film",
    plate: { num: "02", title: "Film & video" },
    image: { file: "film.jpg", alt: "Anamorphic flare over a ridge line at dusk" },
    eyebrow: "Motion pictures",
    heading: ["Frames that", "hold a room."],
    lede: "Film and television, documentaries, brand films and music videos, from the first idea through shoot and edit to the finished cut.",
  },
  {
    id: "sound",
    plate: { num: "03", title: "Audio & podcasts" },
    image: { file: "sound.jpg", alt: "Concentric rings of light above an audio waveform" },
    eyebrow: "Heard, not just seen",
    heading: ["Sound with", "intent."],
    lede: "Podcasts, voice, music and sound for picture, recorded and finished so your story sounds as good as it looks.",
  },
  {
    id: "stills",
    plate: { num: "04", title: "Photo & content" },
    image: { file: "stills.jpg", alt: "Softly lit studio backdrop with a single key light" },
    eyebrow: "Still, and deliberate",
    heading: ["One frame.", "One idea."],
    lede: "Photography, digital media and content creation, so a campaign looks like one idea everywhere it appears.",
  },
];

export const PROCESS: Discipline = {
  id: "process",
  plate: { num: "05", title: "The process" },
  image: { file: "process.jpg", alt: "Out-of-focus set lights" },
  eyebrow: "From brief to release",
  heading: ["One team,", "start to finish."],
  lede: "We shape the idea with you, capture it, finish it and deliver it ready for the screens it has to live on.",
  figs: [
    { value: "1", label: "Develop" },
    { value: "2", label: "Capture" },
    { value: "3", label: "Finish" },
    { value: "4", label: "Deliver" },
  ],
};

/** The space can be rented on its own, without booking the studio to produce anything. */
export const HIRE_TYPE = "Space hire";

export const HIRE = {
  eyebrow: "Rent the space",
  heading: ["Your project,", "our space."] as [string, string],
  intro:
    "Companies, organisations and independent professionals can rent the studio. Bring your own team, or ask about ours.",
  cta: "Enquire about hire",
  uses: [
    "Film & video shoots",
    "Photography sessions",
    "Podcast & audio recording",
    "Rehearsals & workshops",
  ],
} as const;

export const ENQUIRY_TYPES = [
  EVENT_TYPE,
  "Film & video",
  "Audio & podcasts",
  "Photo & content",
  HIRE_TYPE,
  "Something else",
] as const;

export const PREFERRED_CONTACT = ["Call", "Email"] as const;

export const FALLBACK_ERROR = (what: string) =>
  `Something went wrong sending your ${what}. Please email ${SITE.email} and we’ll look after you directly.`;
