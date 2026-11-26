/** The browser never talks to Supabase here, so the session cookie can be hidden from scripts. */
export const SESSION_COOKIE = {
  httpOnly: true,
  sameSite: "lax",
  secure: process.env.NODE_ENV === "production",
  path: "/",
} as const;
