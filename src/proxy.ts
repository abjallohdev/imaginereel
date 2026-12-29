import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { SESSION_COOKIE } from "@/lib/admin/cookies";
import { SITE } from "@/lib/content";
import { hostMove } from "@/lib/hosts";

/**
 * Sends each address to the right host (see lib/hosts.ts), keeps the admin session fresh and stops admin pages being cached or framed. It is not the
 * security check: every page, action and download calls requireAdmin() itself.
 */
export async function proxy(request: NextRequest) {
  const { pathname, search, protocol } = request.nextUrl;
  const move = hostMove({
    host: request.headers.get("host") ?? "",
    path: pathname,
    search,
    protocol,
    adminHost: process.env.ADMIN_HOST ?? "",
    siteOrigin: SITE.origin,
  });
  // A temporary redirect, so browsers don't remember it if the setup changes.
  if (move) return NextResponse.redirect(new URL(move.to, request.url), 307);
  // The public home page is only here for the redirect above.
  if (pathname === "/") return NextResponse.next();

  let response = NextResponse.next({ request });
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_PUBLISHABLE_KEY;

  if (url && key) {
    const supabase = createServerClient(url, key, {
      cookieOptions: SESSION_COOKIE,
      cookies: {
        getAll: () => request.cookies.getAll(),
        setAll: (list) => {
          list.forEach(({ name, value }) => request.cookies.set(name, value));
          response = NextResponse.next({ request });
          list.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
        },
      },
    });
    await supabase.auth.getUser();
  }

  response.headers.set("Cache-Control", "private, no-store");
  response.headers.set("X-Frame-Options", "DENY");
  response.headers.set("X-Robots-Tag", "noindex, nofollow");
  return response;
}

// /attendance is here so staff phones stay signed in.
export const config = { matcher: ["/", "/view-site", "/admin", "/admin/:path*", "/attendance", "/attendance/:path*"] };
