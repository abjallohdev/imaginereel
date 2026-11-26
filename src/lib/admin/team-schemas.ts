import { z } from "zod";

export const ROLES = ["staff", "admin"] as const;

export const memberSchema = z.object({
  name: z.string().trim().min(1, "Enter their name").max(80),
  email: z.string().trim().toLowerCase().min(1, "Enter their email").email("Enter a valid email").max(200),
  role: z.enum(ROLES),
});
export type MemberValues = z.infer<typeof memberSchema>;

export const MIN_PASSWORD = 10;

export const passwordSchema = z
  .object({
    current: z.string().min(1, "Enter your current password").max(72),
    next: z.string().min(MIN_PASSWORD, `Use at least ${MIN_PASSWORD} characters`).max(72, "Use 72 characters or fewer"),
    confirm: z.string(),
  })
  .superRefine((v, ctx) => {
    if (v.next !== v.confirm) ctx.addIssue({ code: "custom", path: ["confirm"], message: "The two don’t match" });
    if (v.next && v.next === v.current) {
      ctx.addIssue({ code: "custom", path: ["next"], message: "Choose a different password" });
    }
  });
export type PasswordValues = z.infer<typeof passwordSchema>;
