"use client";

import { useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { Eye, EyeOff, Loader2, TriangleAlert } from "lucide-react";
import { useForm } from "react-hook-form";
import { Button } from "@/components/ui/button";
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { signIn } from "@/lib/admin/actions";
import { loginSchema, type LoginValues } from "@/lib/admin/schemas";

export function LoginForm() {
  const [error, setError] = useState<string>();
  const [visible, setVisible] = useState(false);
  const [help, setHelp] = useState(false);
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: "", password: "" },
  });

  return (
    <form
      noValidate
      className="flex flex-col gap-6"
      onSubmit={(e) =>
        void handleSubmit(async (values) => {
          setError(undefined);
          const result = await signIn(values);
          if (result.error) return setError(result.error);
          // A full load, so nothing cached for a previous account is reused.
          window.location.replace("/admin");
        })(e)
      }
    >
      <FieldGroup>
        <div className="flex flex-col gap-1.5 text-center">
          <h1 className="text-2xl font-bold tracking-tight">Welcome back</h1>
          <p className="text-sm text-balance text-muted-foreground">Sign in to your studio account</p>
        </div>

        {error ? (
          <p role="alert" className="flex items-start gap-2 rounded-lg border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive">
            <TriangleAlert className="mt-0.5 size-4 shrink-0" />
            {error}
          </p>
        ) : null}

        <Field data-invalid={Boolean(errors.email)}>
          <FieldLabel htmlFor="email">Email</FieldLabel>
          <Input
            id="email"
            type="email"
            autoComplete="username"
            placeholder="you@studio.com"
            className="h-11"
            aria-invalid={Boolean(errors.email)}
            {...register("email")}
          />
          <FieldError>{errors.email?.message}</FieldError>
        </Field>

        <Field data-invalid={Boolean(errors.password)}>
          <div className="flex items-center">
            <FieldLabel htmlFor="password">Password</FieldLabel>
            <button
              type="button"
              aria-expanded={help}
              onClick={() => setHelp((h) => !h)}
              className="ml-auto cursor-pointer text-sm text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
            >
              Forgot your password?
            </button>
          </div>
          <div className="relative">
            <Input
              id="password"
              type={visible ? "text" : "password"}
              autoComplete="current-password"
              className="h-11 pr-11"
              aria-invalid={Boolean(errors.password)}
              {...register("password")}
            />
            <button
              type="button"
              aria-label={visible ? "Hide password" : "Show password"}
              aria-pressed={visible}
              onClick={() => setVisible((v) => !v)}
              className="absolute inset-y-0 right-0 grid w-11 cursor-pointer place-items-center text-muted-foreground hover:text-foreground"
            >
              {visible ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
            </button>
          </div>
          <FieldError>{errors.password?.message}</FieldError>
          {help ? (
            <FieldDescription>
              Ask a studio admin to reset it. They can do that on the Staff page.
            </FieldDescription>
          ) : null}
        </Field>

        <Field>
          <Button type="submit" size="lg" className="h-11" disabled={isSubmitting}>
            {isSubmitting ? <Loader2 className="animate-spin" /> : null}
            {isSubmitting ? "Signing in…" : "Sign in"}
          </Button>
          <FieldDescription className="text-center">
            New to the team? Accounts are created by a studio admin.
          </FieldDescription>
        </Field>
      </FieldGroup>
    </form>
  );
}
