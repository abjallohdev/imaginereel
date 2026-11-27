import { z } from "zod";
import { ENQUIRY_TYPES, PREFERRED_CONTACT } from "@/lib/content";

const name = z.string().trim().min(1, "Please enter your name").max(120);
const email = z.string().trim().min(1, "Please enter your email").email("Please enter a valid email");
const phoneRequired = z
  .string()
  .trim()
  .min(6, "Please enter a phone number")
  .max(32)
  .regex(/^[+\d][\d\s()+-]*$/, "Please enter a valid phone number");
const phoneOptional = z
  .string()
  .trim()
  .max(32)
  .refine((v) => v === "" || /^[+\d][\d\s()+-]{5,}$/.test(v), "Please enter a valid phone number");

/** Honeypot: real people never fill this in. */
const website = z.string().max(0).optional().default("");

/**
 * Hero card. One schema for both depths of ask: an updates request needs only name + email,
 * a call-back request additionally requires a phone number.
 */
export const enquirySchema = z
  .object({
    name,
    email,
    phone: phoneOptional,
    website,
    mode: z.enum(["updates", "callback"]),
  })
  .superRefine((v, ctx) => {
    if (v.mode === "callback" && !phoneRequired.safeParse(v.phone).success) {
      ctx.addIssue({ code: "custom", path: ["phone"], message: "Please enter a valid phone number" });
    }
  });

/** Post-success upsell: just a phone number. */
export const upsellSchema = z.object({ phone: phoneRequired });

/** Contact chapter — one schema, validated per step in the UI. */
export const contactSchema = z.object({
  name,
  email,
  phone: phoneRequired,
  preferred: z.enum(PREFERRED_CONTACT, { message: "Choose one" }),
  enquiry: z.enum(ENQUIRY_TYPES, { message: "Choose a topic" }),
  message: z.string().trim().min(1, "Please tell us how we can help").max(2000),
  service: z.string().max(120),
  budget: z.string().trim().max(60, "Please keep this short"),
  preferredDate: z
    .string()
    .refine((v) => v === "" || /^\d{4}-\d{2}-\d{2}$/.test(v), "Please pick a date"),
  website,
});

export type EnquiryValues = z.input<typeof enquirySchema>;
export type ContactValues = z.input<typeof contactSchema>;

export const CONTACT_STEP_FIELDS: ReadonlyArray<ReadonlyArray<keyof ContactValues>> = [
  ["name", "email"],
  ["phone", "preferred"],
  ["enquiry", "message"],
  ["service", "budget", "preferredDate"],
];

/** Payload accepted by POST /api/lead (client attribution rides along). */
export const leadSchema = z.object({
  intent: z.enum(["updates", "callback", "contact"]),
  name: z.string().trim().min(1).max(120),
  email: z.string().trim().email().max(200).or(z.literal("")).default(""),
  phone: z.string().trim().max(32).default(""),
  preferred: z.string().max(40).optional(),
  enquiry: z.string().max(80).optional(),
  message: z.string().max(2000).optional(),
  service: z.string().trim().max(120).optional(),
  budget: z.string().trim().max(60).optional(),
  preferred_date: z.iso.date().optional(),
  website: z.string().max(200).optional().default(""),
  utm_source: z.string().max(200).optional().default(""),
  utm_medium: z.string().max(200).optional().default(""),
  utm_campaign: z.string().max(200).optional().default(""),
  utm_content: z.string().max(200).optional().default(""),
  utm_term: z.string().max(200).optional().default(""),
  referrer: z.string().max(500).optional().default(""),
});
export type LeadPayload = z.input<typeof leadSchema>;
