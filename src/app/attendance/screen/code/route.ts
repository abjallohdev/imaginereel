import qrcode from "qrcode-generator";
import { connection, NextResponse, type NextRequest } from "next/server";
import { makeCode, secondsLeft } from "@/lib/attendance/code";
import { attendanceClient, pairedScreen } from "@/lib/attendance/data";
import { clock } from "@/lib/studio/dates";

/** How long a "Aminata clocked in" message stays on the screen. */
const SHOW_MS = 15_000;

/** The names of the last few people to scan, first names only: the screen is in public view. */
async function recentScans(now: number) {
  const db = attendanceClient();
  const since = new Date(now - SHOW_MS).toISOString();
  const [ins, outs] = await Promise.all([
    db.from("attendance_shifts").select("id,crew_id,clock_in").eq("in_by", "scan").gt("clock_in", since),
    db.from("attendance_shifts").select("id,crew_id,clock_out").eq("out_by", "scan").gt("clock_out", since),
  ]);
  const events = [
    ...(ins.data ?? []).map((s) => ({ key: `${s.id}in`, crew: s.crew_id, at: s.clock_in as string, did: "in" })),
    ...(outs.data ?? []).map((s) => ({ key: `${s.id}out`, crew: s.crew_id, at: s.clock_out as string, did: "out" })),
  ]
    .sort((a, b) => Date.parse(b.at) - Date.parse(a.at))
    .slice(0, 3);
  if (!events.length) return [];
  const { data: crew } = await db.from("crew").select("id,name").in("id", events.map((e) => e.crew));
  const names = new Map((crew ?? []).map((c) => [c.id, String(c.name).split(" ")[0]]));
  return events.map((e) => ({ key: e.key, text: `${names.get(e.crew) ?? "Someone"} clocked ${e.did}, ${clock(e.at)}` }));
}

export async function GET(request: NextRequest) {
  await connection();
  const screen = await pairedScreen();
  if (!screen) return NextResponse.json({ error: "unpaired" }, { status: 401 });

  const now = Date.now();
  // The address staff phones should open: whatever this screen itself was opened at.
  const host = request.headers.get("host") ?? request.nextUrl.host;
  const protocol = request.headers.get("x-forwarded-proto") ?? request.nextUrl.protocol.replace(":", "");
  const qr = qrcode(0, "M");
  qr.addData(`${protocol}://${host}/attendance/scan?c=${makeCode(screen, now)}`);
  qr.make();

  if (now - Date.parse(screen.last_seen_at ?? "1970-01-01") > 60_000) {
    await attendanceClient().from("attendance_screens").update({ last_seen_at: new Date(now).toISOString() }).eq("id", screen.id);
  }

  return NextResponse.json(
    { svg: qr.createSvgTag({ cellSize: 4, margin: 16, scalable: true }), left: secondsLeft(now), recent: await recentScans(now) },
    { headers: { "Cache-Control": "no-store" } },
  );
}
