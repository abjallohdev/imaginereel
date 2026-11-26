"use client";

import { useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { signIn } from "@/lib/admin/actions";
import { loginSchema, type LoginValues } from "@/lib/admin/schemas";

export function LoginForm() {
  const [error, setError] = useState<string>();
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
      className="a-form"
      noValidate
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
      <Label htmlFor="email">Email</Label>
      <Input id="email" type="email" autoComplete="username" {...register("email")} />
      {errors.email ? <p className="a-error">{errors.email.message}</p> : null}
      <Label htmlFor="password">Password</Label>
      <Input id="password" type="password" autoComplete="current-password" {...register("password")} />
      {errors.password ? <p className="a-error">{errors.password.message}</p> : null}
      <Button type="submit" disabled={isSubmitting}>
        {isSubmitting ? "Signing in…" : "Sign in"}
      </Button>
      {error ? (
        <p className="a-error" role="alert">
          {error}
        </p>
      ) : null}
    </form>
  );
}
