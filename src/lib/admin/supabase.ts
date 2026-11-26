import "server-only";
import { createServerClient } from "@supabase/ssr";
import { createClient } from "@supabase/supabase-js";
import { cookies } from "next/headers";
import { supabaseConfig } from "./config";
import { SESSION_COOKIE } from "./cookies";

/** Acts as the signed-in person: row-level security decides what they can reach. */
export async function sessionClient() {
  const store = await cookies();
  const config = supabaseConfig();
  if (!config) throw new Error("Supabase is not configured");
  return createServerClient(config.url, config.publishableKey, {
    cookieOptions: SESSION_COOKIE,
    cookies: {
      getAll: () => store.getAll(),
      setAll: (list) => {
        try {
          list.forEach(({ name, value, options }) => store.set(name, value, options));
        } catch {
          // Server Components cannot set cookies; the proxy refreshes the session instead.
        }
      },
    },
  });
}

/** Bypasses row-level security. Only for writing visitors' enquiries. */
export function serviceClient() {
  const config = supabaseConfig();
  if (!config) return null;
  return createClient(config.url, config.secretKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
