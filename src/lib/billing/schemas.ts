import { z } from "zod";
import { METHODS } from "./types";

const date = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Pick a date");
const money = z.string().trim().regex(/^\d{1,11}(\.\d{1,2})?$/, "Enter a number such as 1500 or 1500.50");
const positive = money.refine((v) => Number(v) > 0, "Must be more than zero");
const currency = z.enum(["SLE", "USD"]);
const text = (max: number) => z.string().trim().max(max, `Keep this under ${max} characters`);
const optionalId = z.union([z.literal(""), z.uuid()]);

export const documentSchema = z
  .object({
    client_id: z.uuid("Choose a client"),
    project_id: optionalId,
    issue_date: date,
    due_date: date,
    currency,
    tax_name: text(30),
    tax_rate: money.refine((v) => Number(v) <= 100, "100 at most"),
    notes: text(2000),
    items: z
      .array(
        z.object({
          description: text(200).min(1, "Describe the line"),
          quantity: positive,
          price: money,
        }),
      )
      .min(1, "Add at least one line")
      .max(40, "40 lines at most"),
  })
  .refine((v) => v.due_date >= v.issue_date, { path: ["due_date"], message: "Must not be before the issue date" });
export type DocumentValues = z.infer<typeof documentSchema>;

export const paymentSchema = z.object({ amount: positive, entry_date: date, method: z.enum(METHODS) });
export type PaymentValues = z.infer<typeof paymentSchema>;

export const settingsSchema = z.object({
  business_name: text(120).min(1, "This is needed"),
  address: text(300),
  phone: text(60),
  email: z.union([z.literal(""), z.email("Enter a valid email")]),
  tax_name: text(30),
  tax_rate: money.refine((v) => Number(v) <= 100, "100 at most"),
  payment_instructions: text(800),
  terms: text(800),
  due_days: z.string().regex(/^\d{1,3}$/, "Whole days").refine((v) => Number(v) <= 365, "365 at most"),
});
export type SettingsValues = z.infer<typeof settingsSchema>;

export const rateSchema = z.object({ rate: positive, unit: z.enum(["day", "hour"]), currency });
export type RateValues = z.infer<typeof rateSchema>;

export const payoutSchema = z.object({
  crew_id: z.uuid("Choose a person"),
  project_id: optionalId,
  description: text(200).min(1, "What is it for?"),
  work_date: date,
  amount: positive,
  currency,
});
export type PayoutValues = z.infer<typeof payoutSchema>;
