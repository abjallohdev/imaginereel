import { connection } from "next/server";
import { Suspense } from "react";
import { PasswordForm } from "@/components/admin/password-form";
import { PunchPanel, StaffSignIn, StaffSignOut } from "@/components/attendance/staff";
import { changeStaffPassword } from "@/lib/attendance/actions";
import { currentPass, currentPerson, myShifts } from "@/lib/attendance/data";
import { SITE } from "@/lib/content";
import { clock, dayMonth } from "@/lib/studio/dates";

type Search = Promise<{ expired?: string }>;

const Note = ({ children }: { children: React.ReactNode }) => (
  <p className="rounded-lg border bg-card p-4 text-sm">{children}</p>
);

async function Mine({ searchParams }: { searchParams: Search }) {
  // Per request only: it depends on the cookies and the time.
  await connection();
  const [person, pass] = await Promise.all([currentPerson(), currentPass()]);
  const expired = Boolean((await searchParams).expired) && !pass;
  const stale = expired ? <Note>That code had already changed. Scan the one on the screen now.</Note> : null;

  if (!person) {
    return (
      <>
        {stale}
        {pass ? <Note>Code scanned. Sign in within two minutes to clock in or out.</Note> : null}
        <StaffSignIn />
      </>
    );
  }
  if (!person.crew) {
    return (
      <>
        <Note>
          {person.setup
            ? "Attendance isn’t set up yet. An administrator needs to run supabase/013-attendance.sql."
            : "This account isn’t set up to clock in. Ask an administrator."}
        </Note>
        <StaffSignOut />
      </>
    );
  }

  const { rows, open } = await myShifts(person.crew.id);
  return (
    <>
      <div>
        <p className="text-xl font-semibold">{person.crew.name}</p>
        <p className="text-sm text-muted-foreground">
          {open ? `Clocked in since ${clock(open.clock_in)}` : "Not clocked in"}
        </p>
      </div>
      {stale}
      <PunchPanel open={Boolean(open)} scanned={Boolean(pass)} />
      <section className="grid gap-2">
        <h2 className="text-sm font-medium">Your last two weeks</h2>
        {rows.length ? (
          <ul className="divide-y rounded-lg border bg-card text-sm">
            {rows.map((s) => (
              <li key={s.id} className="flex justify-between gap-3 px-3 py-2">
                <span>{dayMonth(s.clock_in)}</span>
                <span className="tabular-nums">
                  {clock(s.clock_in)} – {s.clock_out ? clock(s.clock_out) : s.id === open?.id ? "now" : "no clock-out"}
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-muted-foreground">Nothing yet.</p>
        )}
        <p className="text-xs text-muted-foreground">
          Times are GMT. Managers see these records. If one is wrong, tell a manager.
        </p>
      </section>
      <details className="rounded-lg border bg-card p-3 text-sm">
        <summary className="cursor-pointer font-medium">Change password</summary>
        <div className="pt-3">
          <PasswordForm action={changeStaffPassword} />
        </div>
      </details>
      <StaffSignOut />
    </>
  );
}

export default function AttendancePage({ searchParams }: { searchParams: Search }) {
  return (
    <main className="mx-auto grid w-full max-w-sm content-start gap-4 p-4 py-8">
      <h1 className="text-sm text-muted-foreground">
        <span className="brand">{SITE.name}</span> · Attendance
      </h1>
      <Suspense fallback={<p className="text-muted-foreground">Loading…</p>}>
        <Mine searchParams={searchParams} />
      </Suspense>
    </main>
  );
}
