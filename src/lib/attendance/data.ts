import "server-only";
import { cookies } from "next/headers";
import { sessionClient, serviceClient } from "@/lib/admin/supabase";
import { addDays } from "@/lib/studio/dates";
import { checkPass, claimedScreen, hashToken, STALE_HOURS, type ScreenKey } from "./code";

export const SCREEN_COOKIE = "attendance_screen";
export const PASS_COOKIE = "attendance_pass";
export const DEVICE_COOKIE = "attendance_device";
export const COOKIE = {
  httpOnly: true,
  sameSite: "lax",
  secure: process.env.NODE_ENV === "production",
  path: "/attendance",
} as const;

export type Employment = "salaried" | "freelance";
export type Shift = {
  id: string;
  crew_id: string;
  clock_in: string;
  clock_out: string | null;
  in_by: "scan" | "manager";
  out_by: "scan" | "manager" | null;
  in_device: string | null;
  out_device: string | null;
  note: string | null;
  edited_by: string | null;
};

/**
 * Uses the secret key, which ignores row-level security: only call it after working out who is
 * asking (a manager, the person themselves, or a paired screen).
 */
export function attendanceClient() {
  const client = serviceClient();
  if (!client) throw new Error("Supabase is not configured");
  return client;
}

export const staleBefore = () => new Date(Date.now() - STALE_HOURS * 3600 * 1000).toISOString();

export async function screenById(id: string): Promise<ScreenKey | null> {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const { data } = await attendanceClient().from("attendance_screens").select("id,secret,seq,bumped_at").eq("id", id).maybeSingle();
  return data;
}

/** The screen this browser was paired as, if it still is. */
export async function pairedScreen() {
  const token = (await cookies()).get(SCREEN_COOKIE)?.value;
  if (!token) return null;
  const { data } = await attendanceClient()
    .from("attendance_screens")
    .select("id,name,secret,seq,bumped_at,last_seen_at")
    .eq("token_hash", hashToken(token))
    .maybeSingle();
  return data;
}

/** The screen this phone has just scanned, while its two minutes last. */
export async function currentPass() {
  const pass = (await cookies()).get(PASS_COOKIE)?.value;
  if (!pass) return null;
  const screen = await screenById(claimedScreen(pass));
  return screen && checkPass(screen, pass, Date.now()) ? screen : null;
}

/** The signed-in person, as someone who can clock in. */
export async function currentPerson() {
  const supabase = await sessionClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;

  const db = attendanceClient();
  const { data: link, error } = await db.from("attendance_people").select("crew_id,employment").eq("user_id", user.id).maybeSingle();
  if (error) return { user, crew: null, setup: true as const };
  if (!link) return { user, crew: null };
  const { data: crew } = await db.from("crew").select("id,name,active").eq("id", link.crew_id).maybeSingle();
  return { user, crew: crew?.active ? { id: crew.id as string, name: crew.name as string, employment: link.employment as Employment } : null };
}

/** One person's recent shifts, and whether they count as in right now. */
export async function myShifts(crewId: string) {
  const { data } = await attendanceClient()
    .from("attendance_shifts")
    .select("*")
    .eq("crew_id", crewId)
    .gte("clock_in", addDays(new Date(), -14).toISOString())
    .order("clock_in", { ascending: false });
  const rows = (data ?? []) as Shift[];
  const since = staleBefore();
  return { rows, open: rows.find((s) => !s.clock_out && Date.parse(s.clock_in) > Date.parse(since)) ?? null };
}

/**
 * Changes whenever attendance does, and is much cheaper to ask for than the page: every scan moves
 * a screen's counter (attendance_punch), and every correction by a manager sets edited_at.
 */
export async function changeStamp() {
  const db = attendanceClient();
  const [screens, edit] = await Promise.all([
    db.from("attendance_screens").select("seq"),
    db.from("attendance_shifts").select("edited_at").not("edited_at", "is", null).order("edited_at", { ascending: false }).limit(1),
  ]);
  if (screens.error || edit.error) return null;
  const scans = (screens.data ?? []).reduce((sum, s) => sum + (s.seq as number), 0);
  return `${scans}.${screens.data?.length ?? 0}.${edit.data?.[0]?.edited_at ?? ""}`;
}

/** Everything the dashboard's attendance page shows for one day. Managers only. */
export async function overview(day: Date) {
  const db = attendanceClient();
  const since = staleBefore();
  const [open, onDay, people, crew] = await Promise.all([
    db.from("attendance_shifts").select("*").is("clock_out", null).order("clock_in"),
    db
      .from("attendance_shifts")
      .select("*")
      .gte("clock_in", day.toISOString())
      .lt("clock_in", addDays(day, 1).toISOString())
      .order("clock_in"),
    db.from("attendance_people").select("crew_id,user_id,employment"),
    db.from("crew").select("id,name,job,active").order("name"),
  ]);
  const failed = Boolean(open.error || onDay.error || people.error || crew.error);
  const openRows = (open.data ?? []) as Shift[];
  return {
    failed,
    inNow: openRows.filter((s) => Date.parse(s.clock_in) > Date.parse(since)),
    check: openRows.filter((s) => Date.parse(s.clock_in) <= Date.parse(since)),
    shifts: (onDay.data ?? []) as Shift[],
    people: (people.data ?? []) as { crew_id: string; user_id: string; employment: Employment }[],
    crew: (crew.data ?? []) as { id: string; name: string; job: string | null; active: boolean }[],
  };
}
