"use client";

import { useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { saveBillingSettings } from "@/lib/billing/actions";
import { settingsSchema, type SettingsValues } from "@/lib/billing/schemas";
import { FieldShell } from "./fields";

const FIELDS: { name: keyof SettingsValues; label: string; area?: boolean; half?: boolean; hint?: string }[] = [
  { name: "business_name", label: "Business name" },
  { name: "address", label: "Address", area: true },
  { name: "phone", label: "Phone", half: true },
  { name: "email", label: "Email", half: true },
  { name: "tax_name", label: "Tax name (leave empty if none)", half: true },
  { name: "tax_rate", label: "Tax rate %", half: true },
  { name: "payment_instructions", label: "How to pay (bank or mobile money details)", area: true },
  { name: "terms", label: "Terms printed at the foot", area: true },
  { name: "due_days", label: "Days allowed to pay", half: true },
];

export function SettingsForm({ initial }: { initial: SettingsValues }) {
  const [message, setMessage] = useState<{ text: string; failed: boolean }>();
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<SettingsValues>({ resolver: zodResolver(settingsSchema), defaultValues: initial });

  return (
    <form
      noValidate
      className="max-w-2xl p-4 md:p-6"
      onSubmit={(e) =>
        void handleSubmit(async (values) => {
          const result = await saveBillingSettings(values);
          setMessage(result.error ? { text: result.error, failed: true } : { text: "Saved.", failed: false });
        })(e)
      }
    >
      <Card>
        <CardContent className="grid gap-4 sm:grid-cols-2">
          {FIELDS.map((f) => (
            <FieldShell key={f.name} id={f.name} label={f.label} error={errors[f.name]?.message} className={f.half ? "" : "sm:col-span-2"}>
              {f.area ? <Textarea id={f.name} rows={3} {...register(f.name)} /> : <Input id={f.name} {...register(f.name)} />}
            </FieldShell>
          ))}
          <div className="flex flex-wrap items-center gap-3 sm:col-span-2">
            <Button type="submit" disabled={isSubmitting}>
              Save details
            </Button>
            {message ? (
              <p role="status" className={`text-sm ${message.failed ? "text-destructive" : "text-emerald-700 dark:text-emerald-400"}`}>
                {message.text}
              </p>
            ) : null}
          </div>
        </CardContent>
      </Card>
    </form>
  );
}
