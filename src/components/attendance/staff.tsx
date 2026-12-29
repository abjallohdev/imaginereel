"use client";

import { useState, useTransition } from "react";
import { QrCode } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { signIn } from "@/lib/admin/actions";
import { punch, signOutPhone } from "@/lib/attendance/actions";

export function StaffSignIn() {
  const [error, setError] = useState<string>();
  const [busy, start] = useTransition();
  return (
    <form
      className="grid gap-3"
      onSubmit={(e) => {
        e.preventDefault();
        const data = new FormData(e.currentTarget);
        start(async () => {
          const result = await signIn({ email: String(data.get("email")), password: String(data.get("password")) });
          if (result.error) return setError(result.error);
          window.location.replace("/attendance");
        });
      }}
    >
      <div className="grid gap-1.5">
        <Label htmlFor="email">Email</Label>
        <Input id="email" name="email" type="email" autoComplete="username" required className="h-11" />
      </div>
      <div className="grid gap-1.5">
        <Label htmlFor="password">Password</Label>
        <Input id="password" name="password" type="password" autoComplete="current-password" required className="h-11" />
      </div>
      {error ? (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      ) : null}
      <Button type="submit" disabled={busy} className="h-11">
        {busy ? "Signing in…" : "Sign in"}
      </Button>
    </form>
  );
}

export function PunchPanel({ open, scanned }: { open: boolean; scanned: boolean }) {
  const [message, setMessage] = useState<{ text: string; failed: boolean }>();
  const [busy, start] = useTransition();

  const go = (direction: "in" | "out") =>
    start(async () => {
      const result = await punch(direction);
      setMessage(
        result.error
          ? { text: result.error, failed: true }
          : { text: direction === "in" ? "You’re clocked in." : "You’re clocked out.", failed: false },
      );
    });

  return (
    <div className="grid gap-3">
      {message ? (
        <p
          role="status"
          className={`rounded-lg border p-4 text-center text-base font-medium ${message.failed ? "text-destructive" : "border-emerald-500/40 bg-emerald-500/10"}`}
        >
          {message.text}
        </p>
      ) : null}
      {scanned ? (
        <Button type="button" disabled={busy} onClick={() => go(open ? "out" : "in")} className="h-16 text-lg">
          {busy ? "Saving…" : open ? "Clock out" : "Clock in"}
        </Button>
      ) : message && !message.failed ? null : (
        <p className="flex items-start gap-3 rounded-lg border bg-card p-4 text-sm">
          <QrCode className="size-5 shrink-0" />
          To clock {open ? "out" : "in"}, point your phone’s camera at the code on the studio screen.
        </p>
      )}
    </div>
  );
}

export function StaffSignOut() {
  return (
    <Button
      type="button"
      variant="ghost"
      className="justify-self-start text-muted-foreground"
      onClick={() => void signOutPhone().then(() => window.location.replace("/attendance"))}
    >
      Sign out
    </Button>
  );
}
