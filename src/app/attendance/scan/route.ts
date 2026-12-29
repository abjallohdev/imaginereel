import { NextResponse, type NextRequest } from "next/server";
import { checkCode, claimedScreen, makePass, PASS_SECONDS } from "@/lib/attendance/code";
import { COOKIE, PASS_COOKIE, screenById } from "@/lib/attendance/data";

/** Where the studio screen's QR code leads: swaps a code that is still current for a short pass. */
export async function GET(request: NextRequest) {
  const code = request.nextUrl.searchParams.get("c") ?? "";
  const screen = await screenById(claimedScreen(code));
  const now = Date.now();
  const good = screen && checkCode(screen, code, now);

  // A relative address, so the phone stays on whichever host it scanned.
  const response = new NextResponse(null, {
    status: 303,
    headers: { Location: good ? "/attendance" : "/attendance?expired=1" },
  });
  if (good) response.cookies.set(PASS_COOKIE, makePass(screen, now), { ...COOKIE, maxAge: PASS_SECONDS });
  return response;
}
