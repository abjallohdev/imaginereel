/**
 * The changing code on the studio screen, and the short pass a phone gets for scanning it.
 * Both are signed with the screen's own secret, so nothing here needs storing per scan.
 * Server only (node:crypto), but free of request and database code so it can be checked alone.
 */
import { createHash, createHmac, randomBytes, timingSafeEqual } from "node:crypto";

export const ROTATE_SECONDS = 30;
/** How long a code that has just been replaced still works. */
export const GRACE_SECONDS = 15;
/** How long after scanning someone has to sign in and tap. */
export const PASS_SECONDS = 120;
/** An open shift older than this is "check", not "in". Same figure as 013-attendance.sql. */
export const STALE_HOURS = 12;

export const newSecret = () => randomBytes(32).toString("base64url");
export const hashToken = (token: string) => createHash("sha256").update(token).digest("hex");

const mac = (secret: string, text: string) => createHmac("sha256", secret).update(text).digest("base64url").slice(0, 22);
const same = (a: string, b: string) => a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b));

export type ScreenKey = { id: string; secret: string; seq: number; bumped_at: string | null };

/** The same for the whole 30-second window, unless someone scans. */
export function makeCode(screen: ScreenKey, now: number) {
  const start = Math.floor(now / 1000 / ROTATE_SECONDS) * ROTATE_SECONDS;
  return `${screen.id}.${start}.${screen.seq}.${mac(screen.secret, `code.${screen.id}.${start}.${screen.seq}`)}`;
}

export const secondsLeft = (now: number) => ROTATE_SECONDS - (Math.floor(now / 1000) % ROTATE_SECONDS);

/** Which screen a code or pass claims to be from. Nothing is trusted until it is checked. */
export const claimedScreen = (value: string) => value.split(".")[0] ?? "";

export function checkCode(screen: ScreenKey, code: string, now: number) {
  const [id, start, seq, sign, extra] = code.split(".");
  if (extra !== undefined || id !== screen.id || !sign) return false;
  if (!same(sign, mac(screen.secret, `code.${id}.${start}.${seq}`))) return false;
  const age = now / 1000 - Number(start);
  if (!(age >= -5 && age < ROTATE_SECONDS + GRACE_SECONDS)) return false;
  if (Number(seq) === screen.seq) return true;
  // Someone else has just scanned: the one before still works for a few seconds.
  return Number(seq) === screen.seq - 1 && now - Date.parse(screen.bumped_at ?? "") < GRACE_SECONDS * 1000;
}

export function makePass(screen: ScreenKey, now: number) {
  const expires = Math.floor(now / 1000) + PASS_SECONDS;
  return `${screen.id}.${expires}.${mac(screen.secret, `pass.${screen.id}.${expires}`)}`;
}

export function checkPass(screen: ScreenKey, pass: string, now: number) {
  const [id, expires, sign, extra] = pass.split(".");
  if (extra !== undefined || id !== screen.id || !sign) return false;
  return same(sign, mac(screen.secret, `pass.${id}.${expires}`)) && now / 1000 < Number(expires);
}
