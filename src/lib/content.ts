/**
 * Fixed settings. Editable page text, images and contact details have their defaults in
 * lib/site-content.ts and are changed in the dashboard; events are in lib/events.ts.
 */
export const SITE = {
  name: "iMAGiNEREEL STUDiOS",
  shortName: "iMAGiNEREEL",
  origin: process.env.NEXT_PUBLIC_SITE_ORIGIN ?? "https://www.imaginereelstudios.com",
  description:
    "iMAGiNEREEL STUDiOS — film, audio, photography and creative content in Sierra Leone, with space for hire.",
  email: "info@imaginereelstudios.com",
  location: "Sierra Leone",
  year: 2026,
} as const;

/** Booking link (Calendly). Unset = "Book a call" jumps to the contact form instead. */
export const CALENDLY_URL = process.env.NEXT_PUBLIC_CALENDLY_URL ?? "";

export const NAV_LINKS = [
  { href: "#film", label: "Film" },
  { href: "#sound", label: "Sound" },
  { href: "#stills", label: "Stills" },
  { href: "#process", label: "Process" },
  { href: "#hire", label: "Hire" },
  { href: "/gallery", label: "Gallery" },
  { href: "/about", label: "About" },
  { href: "#contact", label: "Contact" },
] as const;

/** Contact-form topic for questions about whichever event is current. */
export const EVENT_TYPE = "Event";

/** The space can be rented on its own, without booking the studio to produce anything. */
export const HIRE_TYPE = "Space hire";

export const ENQUIRY_TYPES = [
  EVENT_TYPE,
  "Film & video",
  "Audio & podcasts",
  "Photo & content",
  HIRE_TYPE,
  "Something else",
] as const;

export const PREFERRED_CONTACT = ["Call", "Email"] as const;

export const FALLBACK_ERROR = (what: string, email: string) =>
  `Something went wrong sending your ${what}. Please email ${email} and we’ll look after you directly.`;
