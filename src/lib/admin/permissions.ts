/**
 * Who may change what. The database holds the same table in `public.can()` (supabase/011-roles.sql)
 * and is what actually enforces it; this copy decides which pages and buttons to show.
 * Change both together.
 */
export const AREAS = [
  "projects", // project records, stages and teams
  "work", // tasks, deliverables and project files
  "clients",
  "bookings", // studio rooms
  "schedule", // crew and kit assignments, time off
  "equipment", // check-outs and repairs
  "kit", // the equipment list itself
  "paperwork", // releases, permits and licences
  "portfolio", // drafting portfolio pieces
  "money", // quotes, invoices, payments, payouts
  "leads", // website enquiries
  "website", // pages, events, services, testimonials, publishing
  "attendance", // who is in, and corrections. Server-checked only (see 013-attendance.sql)
] as const;
export type Area = (typeof AREAS)[number];

type RoleDef = { label: string; summary: string; areas: readonly Area[] };

export const ROLE_DEFS = {
  super_admin: { label: "Super Admin", summary: "Everything, including other admins", areas: AREAS },
  admin: { label: "Administrator", summary: "Everything, and staff accounts below admin", areas: AREAS },
  project_manager: {
    label: "Project Manager",
    summary: "Projects, clients, bookings, schedules and attendance",
    areas: ["projects", "work", "clients", "bookings", "schedule", "equipment", "paperwork", "portfolio", "attendance"],
  },
  producer: {
    label: "Producer",
    summary: "Projects, bookings and schedules",
    areas: ["projects", "work", "bookings", "schedule", "equipment", "paperwork", "portfolio"],
  },
  photographer: {
    label: "Photographer / Videographer",
    summary: "Tasks, files, check-outs and releases",
    areas: ["work", "equipment", "paperwork", "portfolio"],
  },
  editor: { label: "Video Editor", summary: "Tasks and project files", areas: ["work", "portfolio"] },
  finance: { label: "Finance Officer", summary: "Quotes, invoices, payments and payouts", areas: ["money"] },
  sales: {
    label: "Sales / Marketing",
    summary: "Enquiries, clients, new projects and bookings",
    areas: ["leads", "clients", "projects", "bookings"],
  },
  equipment: {
    label: "Equipment Manager",
    summary: "The kit list, check-outs, repairs and assignments",
    areas: ["equipment", "kit", "schedule"],
  },
  content: { label: "Content Manager", summary: "The website, services and portfolio", areas: ["website", "portfolio"] },
  viewer: { label: "Viewer", summary: "Can look, but change nothing", areas: [] },
} as const satisfies Record<string, RoleDef>;

export type Role = keyof typeof ROLE_DEFS;
export const ROLES = Object.keys(ROLE_DEFS) as [Role, ...Role[]];

/** "staff" is the old name, from before 011-roles.sql; it did what a project manager does. */
export const toRole = (value: unknown): Role =>
  value === "staff" ? "project_manager" : typeof value === "string" && Object.hasOwn(ROLE_DEFS, value) ? (value as Role) : "viewer";

export const isAdminRole = (role: Role) => role === "super_admin" || role === "admin";

/** `"admin"` stands for the things only administrators do. */
export type Need = Area | "admin";

export const allows = (role: Role, need: Need) =>
  need === "admin" ? isAdminRole(role) : (ROLE_DEFS[role].areas as readonly Area[]).includes(need);

export const roleLabel = (role: Role) => ROLE_DEFS[role].label;
