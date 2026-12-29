import { requireArea } from "@/lib/admin/auth";
import { changeStamp } from "@/lib/attendance/data";

/** The open attendance page asks this every couple of seconds, and reloads when the answer changes. */
export async function GET() {
  await requireArea("attendance");
  return Response.json({ stamp: await changeStamp() }, { headers: { "Cache-Control": "no-store" } });
}
