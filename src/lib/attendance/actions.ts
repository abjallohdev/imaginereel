"use server";

import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { z } from "zod";
import { requireAdmin, requireArea } from "@/lib/admin/auth";
import { sessionClient } from "@/lib/admin/supabase";
import { changePassword, temporaryPassword } from "@/lib/admin/team";
import type { PasswordValues } from "@/lib/admin/team-schemas";
import { hashToken, newSecret } from "./code";
import { attendanceClient, COOKIE, currentPass, currentPerson, DEVICE_COOKIE, PASS_COOKIE, SCREEN_COOKIE } from "./data";

type Result = { error?: string; password?: string };

const YEAR = 60 * 60 * 24 * 365;
const NOT_SET_UP = "Run supabase/013-attendance.sql in the Supabase SQL editor first.";

const done = () => revalidatePath("/admin/attendance");

async function record(actor: { id: string; email?: string }, action: string, id: string, label: string) {
  const { error } = await attendanceClient()
    .from("activity_log")
    .insert({ actor_id: actor.id, actor_email: actor.email, action, area: "attendance", record_id: id, label });
  if (error) console.error("[activity] not recorded:", error.message);
}

/* ---------- on a staff member's phone ---------- */

export async function punch(direction: "in" | "out"): Promise<Result> {
  if (direction !== "in" && direction !== "out") return { error: "Invalid input." };
  const person = await currentPerson();
  if (!person?.crew) return { error: "Sign in with your staff account first." };
  const screen = await currentPass();
  if (!screen) return { error: "That scan has expired. Scan the code on the studio screen again." };

  const store = await cookies();
  const device = store.get(DEVICE_COOKIE)?.value ?? randomUUID();
  const { data, error } = await attendanceClient().rpc("attendance_punch", {
    p_crew: person.crew.id,
    p_direction: direction,
    p_device: device,
    p_screen: screen.id,
  });
  if (error) return { error: "Couldn’t record that. Please try again." };
  if (data === "already_in") return { error: "You’re already clocked in." };
  if (data === "not_in") return { error: "You aren’t clocked in." };
  if (data !== "ok") return { error: "Couldn’t record that. Please try again." };

  // One scan, one tap.
  store.set(PASS_COOKIE, "", { ...COOKIE, maxAge: 0 });
  store.set(DEVICE_COOKIE, device, { ...COOKIE, maxAge: YEAR });
  done();
  return {};
}

export async function signOutPhone() {
  const supabase = await sessionClient();
  // This device only: signing out here mustn't sign them out of the dashboard elsewhere.
  await supabase.auth.signOut({ scope: "local" });
}

export async function changeStaffPassword(values: PasswordValues): Promise<Result> {
  const person = await currentPerson();
  if (!person?.crew) return { error: "Sign in with your staff account first." };
  return changePassword(await sessionClient(), person.user, values);
}

/* ---------- corrections, by a manager ---------- */

const stamp = z.string().regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/);
const entrySchema = z.object({
  id: z.uuid().nullable(),
  crew_id: z.uuid(),
  clock_in: stamp,
  clock_out: stamp.or(z.literal("")),
  note: z.string().trim().min(3).max(200),
});
export type Entry = z.input<typeof entrySchema>;

/** Times are typed as GMT, which is Sierra Leone's local time. */
const gmt = (value: string) => new Date(`${value}:00Z`).toISOString();

export async function saveShift(entry: Entry): Promise<Result> {
  const { user } = await requireArea("attendance");
  const parsed = entrySchema.safeParse(entry);
  if (!parsed.success) return { error: "Fill in the person, the time in and a reason." };
  const { id, crew_id, note } = parsed.data;
  const clock_in = gmt(parsed.data.clock_in);
  const clock_out = parsed.data.clock_out ? gmt(parsed.data.clock_out) : null;
  if (Date.parse(clock_in) > Date.now() + 60_000 || (clock_out && Date.parse(clock_out) > Date.now() + 60_000)) {
    return { error: "A time can’t be in the future." };
  }
  if (clock_out && clock_out <= clock_in) return { error: "The time out must be after the time in." };

  const db = attendanceClient();
  const edit = { note, edited_by: user.email ?? "", edited_at: new Date().toISOString() };
  let result;
  if (id) {
    const { data: before } = await db.from("attendance_shifts").select("*").eq("id", id).maybeSingle();
    if (!before) return { error: "That entry no longer exists." };
    // The inputs hold whole minutes: an untouched time keeps its seconds and "scan" mark.
    const unchanged = (a: string | null, b: string | null) => (a ?? "").slice(0, 16) === (b ? new Date(b).toISOString().slice(0, 16) : "");
    result = await db
      .from("attendance_shifts")
      .update({
        ...edit,
        ...(unchanged(clock_in, before.clock_in) ? {} : { clock_in, in_by: "manager" }),
        ...(unchanged(clock_out, before.clock_out) ? {} : { clock_out, out_by: clock_out ? "manager" : null }),
      })
      .eq("id", id)
      .select("id");
  } else {
    result = await db
      .from("attendance_shifts")
      .insert({ ...edit, crew_id, clock_in, clock_out, in_by: "manager", out_by: clock_out ? "manager" : null })
      .select("id");
  }
  if (result.error || !result.data?.length) {
    return { error: result.error?.code === "23514" ? "The time out must be after the time in." : "Couldn’t save. Please try again." };
  }
  const { data: crew } = await db.from("crew").select("name").eq("id", crew_id).maybeSingle();
  await record(user, id ? "corrected" : "added", result.data[0].id, `${crew?.name ?? "Someone"}: ${note}`);
  done();
  return {};
}

/* ---------- logins, by an administrator ---------- */

const employment = z.enum(["salaried", "freelance"]);

/** Dashboard members keep their own login; everyone else's exists only for attendance. */
async function isMember(userId: string) {
  const { data, error } = await attendanceClient().from("admins").select("user_id").eq("user_id", userId).maybeSingle();
  // If unsure, treat them as a member, so their account is never deleted or reset by mistake.
  return Boolean(error || data);
}

async function memberIdByEmail(email: string) {
  const db = attendanceClient();
  const { data } = await db.from("admins").select("user_id");
  for (const row of data ?? []) {
    const { data: found } = await db.auth.admin.getUserById(row.user_id);
    if (found.user?.email?.toLowerCase() === email) return row.user_id as string;
  }
  return null;
}

export async function giveLogin(crewId: string, email: string, type: string): Promise<Result> {
  const { user: actor } = await requireAdmin();
  const address = z.string().trim().toLowerCase().pipe(z.email().max(200)).safeParse(email);
  const kind = employment.safeParse(type);
  if (!z.uuid().safeParse(crewId).success || !address.success || !kind.success) return { error: "Enter a valid email." };

  const db = attendanceClient();
  const { data: crew } = await db.from("crew").select("name").eq("id", crewId).maybeSingle();
  if (!crew) return { error: "That person isn’t on the crew list." };
  const { data: linked, error: setup } = await db.from("attendance_people").select("crew_id").eq("crew_id", crewId).maybeSingle();
  if (setup) return { error: NOT_SET_UP };
  if (linked) return { error: "They already have a login." };

  let userId = await memberIdByEmail(address.data);
  let password: string | undefined;
  if (!userId) {
    password = temporaryPassword();
    const { data, error } = await db.auth.admin.createUser({
      email: address.data,
      password,
      email_confirm: true,
      user_metadata: { full_name: crew.name },
    });
    // Never attach to an unknown existing account: someone else may hold its password.
    if (error || !data.user) {
      return { error: /already|registered|exists/i.test(error?.message ?? "") ? "An account with that email already exists." : "Couldn’t create the login." };
    }
    userId = data.user.id;
  }

  const { error } = await db.from("attendance_people").insert({ crew_id: crewId, user_id: userId, employment: kind.data });
  if (error) {
    if (password) await db.auth.admin.deleteUser(userId);
    return { error: error.code === "23505" ? "That login already belongs to another person." : "Couldn’t save." };
  }
  await record(actor, "added", crewId, `${crew.name} can clock in as ${address.data}`);
  done();
  return { password };
}

export async function setEmployment(crewId: string, type: string): Promise<Result> {
  await requireAdmin();
  const kind = employment.safeParse(type);
  if (!z.uuid().safeParse(crewId).success || !kind.success) return { error: "Invalid input." };
  const { data, error } = await attendanceClient()
    .from("attendance_people")
    .update({ employment: kind.data })
    .eq("crew_id", crewId)
    .select("crew_id");
  if (error || !data?.length) return { error: "Couldn’t save." };
  done();
  return {};
}

async function linkFor(crewId: string) {
  if (!z.uuid().safeParse(crewId).success) return null;
  const { data } = await attendanceClient().from("attendance_people").select("user_id").eq("crew_id", crewId).maybeSingle();
  return data;
}

export async function resetStaffPassword(crewId: string): Promise<Result> {
  const { user: actor } = await requireAdmin();
  const link = await linkFor(crewId);
  if (!link) return { error: "They have no login." };
  if (await isMember(link.user_id)) return { error: "They use their dashboard login: reset it on the Staff page." };
  const password = temporaryPassword();
  const { error } = await attendanceClient().auth.admin.updateUserById(link.user_id, { password });
  if (error) return { error: "Couldn’t reset the password." };
  await record(actor, "password reset", crewId, "attendance login");
  return { password };
}

export async function removeLogin(crewId: string): Promise<Result> {
  const { user: actor } = await requireAdmin();
  const link = await linkFor(crewId);
  if (!link) return { error: "They have no login." };
  const db = attendanceClient();
  // Deleting an attendance-only account removes the link with it. Shifts are kept either way.
  const { error } = (await isMember(link.user_id))
    ? await db.from("attendance_people").delete().eq("crew_id", crewId)
    : await db.auth.admin.deleteUser(link.user_id);
  if (error) return { error: "Couldn’t remove it." };
  await record(actor, "removed", crewId, "attendance login");
  done();
  return {};
}

/* ---------- the studio screen ---------- */

/** Turns the browser the administrator is using into the studio screen, and signs them out of it. */
export async function pairThisDevice(name: string): Promise<Result> {
  const { user: actor, supabase } = await requireAdmin();
  const label = z.string().trim().min(1).max(60).safeParse(name);
  if (!label.success) return { error: "Give the screen a name." };

  const token = newSecret();
  const { data, error } = await attendanceClient()
    .from("attendance_screens")
    .insert({ name: label.data, token_hash: hashToken(token), secret: newSecret() })
    .select("id");
  if (error || !data?.length) return { error: NOT_SET_UP };
  (await cookies()).set(SCREEN_COOKIE, token, { ...COOKIE, maxAge: YEAR });
  await record(actor, "added", data[0].id, `screen “${label.data}”`);
  await supabase.auth.signOut({ scope: "local" });
  return {};
}

export async function removeScreen(id: string): Promise<Result> {
  const { user: actor } = await requireAdmin();
  if (!z.uuid().safeParse(id).success) return { error: "Invalid input." };
  const { data, error } = await attendanceClient().from("attendance_screens").delete().eq("id", id).select("name");
  if (error || !data?.length) return { error: "Couldn’t remove it." };
  await record(actor, "removed", id, `screen “${data[0].name}”`);
  done();
  return {};
}
