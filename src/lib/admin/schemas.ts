import { z } from "zod";
import { STATUSES } from "./leads";

export const loginSchema = z.object({
  email: z.string().trim().min(1, "Enter your email").email("Enter a valid email"),
  password: z.string().min(1, "Enter your password").max(200),
});
export type LoginValues = z.infer<typeof loginSchema>;

export const leadUpdateSchema = z.object({
  status: z.enum(STATUSES),
  notes: z.string().max(4000, "Keep notes under 4000 characters"),
});
export type LeadUpdate = z.infer<typeof leadUpdateSchema>;
