"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition, type ReactElement, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  giveLogin,
  pairThisDevice,
  removeLogin,
  removeScreen,
  resetStaffPassword,
  saveShift,
  setEmployment,
} from "@/lib/attendance/actions";

const SELECT = "h-8 rounded-lg border border-input bg-background px-2 text-sm";

const Problem = ({ text }: { text?: string }) =>
  text ? (
    <p role="alert" className="text-sm text-destructive">
      {text}
    </p>
  ) : null;

/** How often an open page checks for new scans, so one shows up almost at once. */
const CHECK_MS = 2000;
/** And a full reload now and then, for what a check can't see, such as a shift passing 12 hours. */
const RELOAD_MS = 60_000;

/** Keeps "who's in" current without anyone reloading. */
export function AutoRefresh() {
  const router = useRouter();
  useEffect(() => {
    let stopped = false;
    let timer: ReturnType<typeof setTimeout>;
    let seen: string | null = null;
    let loaded = Date.now();
    async function check() {
      if (document.visibilityState === "visible") {
        try {
          const response = await fetch("/admin/attendance/stamp", { cache: "no-store" });
          const { stamp } = (await response.json()) as { stamp: string | null };
          // The first answer reloads too: someone may have scanned while the page was loading.
          if (!stopped && (stamp !== seen || Date.now() - loaded >= RELOAD_MS)) {
            seen = stamp;
            loaded = Date.now();
            router.refresh();
          }
        } catch {
          // Signed out or offline: the next check tries again.
        }
      }
      if (!stopped) timer = setTimeout(check, CHECK_MS);
    }
    void check();
    return () => {
      stopped = true;
      clearTimeout(timer);
    };
  }, [router]);
  return null;
}

type Existing = { id: string; crew_id: string; who: string; clock_in: string; clock_out: string | null };
type Person = { value: string; label: string };

/** "2026-12-01T09:00" in GMT, as the date-and-time box wants it. */
const box = (value: string | null | undefined) => (value ? new Date(value).toISOString().slice(0, 16) : "");

function EntryForm({ people, entry, day, close }: { people: Person[]; entry?: Existing; day?: string; close: () => void }) {
  const [error, setError] = useState<string>();
  const [busy, start] = useTransition();
  return (
    <form
      className="grid gap-3"
      onSubmit={(e) => {
        e.preventDefault();
        const data = new FormData(e.currentTarget);
        const text = (key: string) => String(data.get(key) ?? "");
        start(async () => {
          const result = await saveShift({
            id: entry?.id ?? null,
            crew_id: entry?.crew_id ?? text("crew_id"),
            clock_in: text("clock_in"),
            clock_out: text("clock_out"),
            note: text("note"),
          });
          if (result.error) return setError(result.error);
          close();
        });
      }}
    >
      {entry ? null : (
        <div className="grid gap-1.5">
          <Label htmlFor="crew_id">Person</Label>
          <select id="crew_id" name="crew_id" required defaultValue="" className={SELECT}>
            <option value="" disabled>
              Choose…
            </option>
            {people.map((p) => (
              <option key={p.value} value={p.value}>
                {p.label}
              </option>
            ))}
          </select>
        </div>
      )}
      <div className="grid gap-1.5">
        <Label htmlFor="clock_in">Time in (GMT)</Label>
        <Input id="clock_in" name="clock_in" type="datetime-local" required defaultValue={entry ? box(entry.clock_in) : `${day}T09:00`} />
      </div>
      <div className="grid gap-1.5">
        <Label htmlFor="clock_out">Time out (GMT), if they have left</Label>
        <Input id="clock_out" name="clock_out" type="datetime-local" defaultValue={box(entry?.clock_out)} />
      </div>
      <div className="grid gap-1.5">
        <Label htmlFor="note">Reason</Label>
        <Input id="note" name="note" required minLength={3} maxLength={200} placeholder="Phone battery was flat" />
      </div>
      <Problem text={error} />
      <Button type="submit" disabled={busy}>
        {busy ? "Saving…" : "Save"}
      </Button>
    </form>
  );
}

export function EntryDialog({
  trigger,
  children,
  ...form
}: {
  trigger: ReactElement;
  children: ReactNode;
  people: Person[];
  entry?: Existing;
  day?: string;
}) {
  const [open, setOpen] = useState(false);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={trigger}>{children}</DialogTrigger>
      <DialogContent>
        <DialogTitle>{form.entry ? `Correct ${form.entry.who}’s entry` : "Add an entry"}</DialogTitle>
        <DialogDescription>Your name and the reason are kept with it.</DialogDescription>
        {open ? <EntryForm {...form} close={() => setOpen(false)} /> : null}
      </DialogContent>
    </Dialog>
  );
}

/** Shown once. It is not stored anywhere we can read it back from. */
function PasswordOnce({ password, close }: { password?: string; close: () => void }) {
  return (
    <Dialog open={Boolean(password)} onOpenChange={(open) => !open && close()}>
      <DialogContent>
        <DialogTitle>Temporary password</DialogTitle>
        <DialogDescription>
          Give it to them privately. It won’t be shown again. They sign in after scanning the studio code, and can change it
          there.
        </DialogDescription>
        <code data-testid="temp-password" className="rounded-lg border bg-muted px-3 py-2 text-base break-all">
          {password}
        </code>
        <Button type="button" onClick={close}>
          Done
        </Button>
      </DialogContent>
    </Dialog>
  );
}

const TypeSelect = (props: React.ComponentProps<"select">) => (
  <select {...props} className={SELECT}>
    <option value="salaried">Salaried</option>
    <option value="freelance">Freelance</option>
  </select>
);

export function LoginControls({
  crewId,
  name,
  login,
}: {
  crewId: string;
  name: string;
  login: { type: string; member: boolean } | null;
}) {
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string>();
  const [password, setPassword] = useState<string>();
  const [busy, start] = useTransition();

  const run = (work: () => Promise<{ error?: string; password?: string }>, after?: () => void) =>
    start(async () => {
      setError(undefined);
      const result = await work();
      if (result.error) return setError(result.error);
      setPassword(result.password);
      after?.();
    });

  return (
    <div className="flex flex-wrap items-center gap-2">
      {login ? (
        <>
          <TypeSelect
            aria-label={`${name}: salaried or freelance`}
            value={login.type}
            disabled={busy}
            onChange={(e) => {
              const type = e.target.value;
              run(() => setEmployment(crewId, type));
            }}
          />
          {login.member ? null : (
            <Button type="button" size="sm" variant="outline" disabled={busy} onClick={() => confirm(`Reset ${name}’s password?`) && run(() => resetStaffPassword(crewId))}>
              Reset password
            </Button>
          )}
          <Button
            type="button"
            size="sm"
            variant="ghost"
            disabled={busy}
            onClick={() => confirm(`Stop ${name} clocking in? Past records are kept.`) && run(() => removeLogin(crewId))}
          >
            Remove login
          </Button>
        </>
      ) : (
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger render={<Button size="sm" aria-label={`Give ${name} a login`} />}>Give login</DialogTrigger>
          <DialogContent>
            <DialogTitle>A login for {name}</DialogTitle>
            <DialogDescription>It lets them clock in and see their own record, nothing else.</DialogDescription>
            <form
              className="grid gap-3"
              onSubmit={(e) => {
                e.preventDefault();
                const data = new FormData(e.currentTarget);
                run(
                  () => giveLogin(crewId, String(data.get("email")), String(data.get("type"))),
                  () => setOpen(false),
                );
              }}
            >
              <div className="grid gap-1.5">
                <Label htmlFor="login-email">Email</Label>
                <Input id="login-email" name="email" type="email" required autoComplete="off" />
              </div>
              <div className="grid gap-1.5">
                <Label htmlFor="login-type">Type</Label>
                <TypeSelect id="login-type" name="type" defaultValue="salaried" />
              </div>
              <Problem text={error} />
              <Button type="submit" disabled={busy}>
                {busy ? "Creating…" : "Create login"}
              </Button>
            </form>
          </DialogContent>
        </Dialog>
      )}
      {open ? null : <Problem text={error} />}
      <PasswordOnce password={password} close={() => setPassword(undefined)} />
    </div>
  );
}

export function PairScreen() {
  const [error, setError] = useState<string>();
  const [busy, start] = useTransition();
  return (
    <form
      className="flex flex-wrap items-end gap-2 border-t pt-3"
      onSubmit={(e) => {
        e.preventDefault();
        const name = String(new FormData(e.currentTarget).get("screen"));
        if (!confirm("Use THIS device as the studio screen? You will be signed out on it.")) return;
        start(async () => {
          const result = await pairThisDevice(name);
          if (result.error) return setError(result.error);
          window.location.replace("/attendance/screen");
        });
      }}
    >
      <div className="grid gap-1.5">
        <Label htmlFor="screen">Screen name</Label>
        <Input id="screen" name="screen" required maxLength={60} defaultValue="Front desk" />
      </div>
      <Button type="submit" variant="outline" disabled={busy}>
        Use this device as the screen
      </Button>
      <Problem text={error} />
    </form>
  );
}

export function RemoveScreen({ id, name }: { id: string; name: string }) {
  const [error, setError] = useState<string>();
  const [busy, start] = useTransition();
  return (
    <>
      <Button
        type="button"
        size="sm"
        variant="ghost"
        disabled={busy}
        onClick={() => {
          if (!confirm(`Remove “${name}”? It will stop showing codes.`)) return;
          start(async () => setError((await removeScreen(id)).error));
        }}
      >
        Remove
      </Button>
      <Problem text={error} />
    </>
  );
}
