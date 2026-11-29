/**
 * The dashboard on its own subdomain. Setting ADMIN_HOST (for example admin.example.com) turns it
 * on; leave it unset locally and on previews, and everything stays on one address.
 */
export type HostMove = { to: string } | null;

/** "https://Admin.Example.com/" and "admin.example.com" mean the same host. */
export const cleanHost = (value: string | undefined) =>
  (value ?? "").trim().toLowerCase().replace(/^https?:\/\//, "").replace(/\/.*$/, "");

/** Where a request should be sent instead, if anywhere. */
export function hostMove({
  host,
  path,
  search,
  protocol,
  adminHost,
  siteOrigin,
}: {
  host: string;
  path: string;
  search: string;
  protocol: string;
  adminHost: string;
  siteOrigin: string;
}): HostMove {
  const admin = cleanHost(adminHost);
  const site = cleanHost(siteOrigin);
  // Pointing both at one host would send visitors round in circles.
  const split = Boolean(admin) && admin !== site;
  const onAdmin = split && cleanHost(host) === admin;

  // The dashboard's "View website" links. On one address it is simply the home page.
  if (path === "/view-site") return { to: onAdmin ? new URL("/", siteOrigin).href : "/" };
  if (!split) return null;
  if (onAdmin) return path === "/" ? { to: "/admin" } : null;
  if (path === "/admin" || path.startsWith("/admin/")) return { to: `${protocol}//${admin}${path}${search}` };
  return null;
}
