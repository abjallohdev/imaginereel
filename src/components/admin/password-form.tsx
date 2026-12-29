"use client";

import { useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { changeOwnPassword } from "@/lib/admin/team-actions";
import { passwordSchema, type PasswordValues } from "@/lib/admin/team-schemas";

const FIELDS = [
  { name: "current", label: "Current password", autoComplete: "current-password" },
  { name: "next", label: "New password", autoComplete: "new-password" },
  { name: "confirm", label: "New password again", autoComplete: "new-password" },
] as const;

/** `action` is for people who aren’t dashboard members (the attendance page). */
export function PasswordForm({ action = changeOwnPassword }: { action?: typeof changeOwnPassword }) {
  const [message, setMessage] = useState<{ text: string; failed: boolean }>();
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<PasswordValues>({
    resolver: zodResolver(passwordSchema),
    defaultValues: { current: "", next: "", confirm: "" },
  });

  return (
    <form
      noValidate
      className="grid gap-4"
      onSubmit={(e) =>
        void handleSubmit(async (values) => {
          setMessage(undefined);
          const result = await action(values);
          if (result.error) return setMessage({ text: result.error, failed: true });
          reset();
          setMessage({ text: "Password changed.", failed: false });
        })(e)
      }
    >
      {FIELDS.map((f) => (
        <div key={f.name} className="grid gap-1.5">
          <Label htmlFor={f.name}>{f.label}</Label>
          <Input id={f.name} type="password" autoComplete={f.autoComplete} {...register(f.name)} />
          {errors[f.name] ? <p className="text-xs text-destructive">{errors[f.name]?.message}</p> : null}
        </div>
      ))}
      <Button type="submit" disabled={isSubmitting}>
        {isSubmitting ? "Changing…" : "Change password"}
      </Button>
      {message ? (
        <p role="status" className={`text-sm ${message.failed ? "text-destructive" : "text-emerald-700 dark:text-emerald-400"}`}>
          {message.text}
        </p>
      ) : null}
    </form>
  );
}
