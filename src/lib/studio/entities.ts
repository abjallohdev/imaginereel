/**
 * Every studio record, described once. The same definition drives the form, the validation in
 * the browser and again on the server, and which role may touch it.
 */
import { z } from "zod";
import type { Need } from "@/lib/admin/permissions";
import { AGREEMENT_STATUSES, AGREEMENT_TYPES } from "./legal";
import { SERVICES, SOURCES, STAGES, WORK_STAGES } from "./pipeline";

export type Option = { value: string; label: string };

export type Field = {
  name: string;
  label: string;
  type: "text" | "email" | "tel" | "url" | "textarea" | "select" | "date" | "datetime" | "money" | "image";
  required?: boolean;
  max?: number;
  /** Fixed choices. Selects without these are filled by the page (rooms, projects …). */
  options?: Option[];
  initial?: string;
  half?: boolean;
};

type Entity = {
  label: string;
  table: string;
  /** Who may add and edit: a part of the studio's work, or admins only. */
  needs: Need;
  /** The same people may delete these. Otherwise deleting is for admins. */
  deleteWithEdit?: boolean;
  fields: Field[];
};

const choices = (...values: string[]): Option[] =>
  values.map((value) => ({
    value,
    label: value.replace(/_/g, " ").replace(/^./, (c) => c.toUpperCase()),
  }));

export const CURRENCIES = ["SLE", "USD"] as const;
export type Currency = (typeof CURRENCIES)[number];

export const FINANCE_KINDS: Option[] = [
  { value: "agreed", label: "Agreed fee (what the client will pay)" },
  { value: "income", label: "Payment received" },
  { value: "budget", label: "Budget (planned cost)" },
  { value: "expense", label: "Expense (money spent)" },
];

const yesNo: Option[] = [{ value: "true", label: "Yes" }, { value: "false", label: "No" }];
/** Stored as true/false in the database, chosen as Yes/No in the form. */
const BOOLEANS = ["active", "on_hold", "available", "featured", "client_cleared", "consent"];

export const PRICING_MODELS: Option[] = [
  { value: "quote", label: "Price on request" },
  { value: "fixed", label: "Fixed price" },
  { value: "starting_from", label: "Starting from" },
  { value: "hourly", label: "Per hour" },
  { value: "daily", label: "Per day" },
  { value: "package", label: "Package" },
];
export const PORTFOLIO_STATUSES: Option[] = choices("draft", "in_review", "published");

const stageChoice: Field = {
  name: "stage",
  label: "Stage",
  type: "select",
  options: [{ value: "", label: "Any time" }, ...WORK_STAGES],
  half: true,
};

const notes: Field = { name: "notes", label: "Notes", type: "textarea", max: 2000 };

export const ENTITIES = {
  service: {
    label: "service",
    table: "services",
    needs: "website",
    deleteWithEdit: true,
    fields: [
      { name: "name", label: "Service name", type: "text", required: true, max: 120 },
      { name: "category", label: "Category", type: "select", options: SERVICES, initial: "film", required: true, half: true },
      { name: "available", label: "Show on the website", type: "select", options: yesNo, initial: "false", required: true, half: true },
      { name: "description", label: "Description", type: "textarea", max: 600 },
      { name: "pricing_model", label: "Pricing", type: "select", options: PRICING_MODELS, initial: "quote", required: true },
      { name: "base_price", label: "Price (leave empty if on request)", type: "money", half: true },
      { name: "currency", label: "Currency", type: "select", options: CURRENCIES.map((c) => ({ value: c, label: c })), initial: "SLE", required: true, half: true },
      { name: "addons", label: "Add-ons, one per line", type: "textarea", max: 600 },
      { name: "delivery_time", label: "Typical delivery time", type: "text", max: 80, half: true },
      { name: "featured", label: "Highlight it", type: "select", options: yesNo, initial: "false", required: true, half: true },
    ],
  },
  portfolio: {
    label: "portfolio piece",
    table: "portfolio_items",
    needs: "portfolio",
    fields: [
      { name: "title", label: "Title", type: "text", required: true, max: 120 },
      { name: "image_url", label: "Cover picture", type: "image", max: 500 },
      { name: "category", label: "Category", type: "select", options: SERVICES, initial: "film", required: true, half: true },
      { name: "client_credit", label: "Client credit (public)", type: "text", max: 120, half: true },
      { name: "summary", label: "About the work (public)", type: "textarea", max: 600 },
      { name: "video_url", label: "Link to watch or listen", type: "url", max: 500 },
      { name: "project_id", label: "Project (internal)", type: "select" },
      { name: "client_cleared", label: "Client agreed to show it", type: "select", options: yesNo, initial: "false", required: true, half: true },
      { name: "status", label: "Status", type: "select", options: PORTFOLIO_STATUSES, initial: "draft", required: true, half: true },
      { name: "featured", label: "Show first", type: "select", options: yesNo, initial: "false", required: true },
      { name: "review_note", label: "Review note (internal)", type: "textarea", max: 500 },
    ],
  },
  testimonial: {
    label: "testimonial",
    table: "testimonials",
    needs: "website",
    deleteWithEdit: true,
    fields: [
      { name: "quote", label: "What they said", type: "textarea", required: true, max: 500 },
      { name: "author", label: "Name", type: "text", required: true, max: 80, half: true },
      { name: "role", label: "Role or company", type: "text", max: 100, half: true },
      { name: "project_id", label: "Project (internal)", type: "select" },
      { name: "consent", label: "They agreed to be quoted", type: "select", options: yesNo, initial: "false", required: true, half: true },
      { name: "status", label: "Status", type: "select", options: choices("draft", "published"), initial: "draft", required: true, half: true },
    ],
  },
  room: {
    label: "room",
    table: "rooms",
    needs: "admin",
    fields: [
      { name: "name", label: "Room name", type: "text", required: true, max: 60 },
      {
        name: "active",
        label: "Can be booked",
        type: "select",
        options: [{ value: "true", label: "Yes" }, { value: "false", label: "No" }],
        initial: "true",
        required: true,
      },
      notes,
    ],
  },
  agreement: {
    label: "document",
    table: "agreements",
    needs: "paperwork",
    fields: [
      { name: "type", label: "Type", type: "select", options: AGREEMENT_TYPES, initial: "talent_release", required: true, half: true },
      { name: "status", label: "Status", type: "select", options: AGREEMENT_STATUSES, initial: "needed", required: true, half: true },
      { name: "title", label: "Title", type: "text", required: true, max: 160 },
      { name: "party", label: "Who it is with", type: "text", max: 160 },
      { name: "project_id", label: "Project (optional)", type: "select" },
      { name: "client_id", label: "Client (optional)", type: "select", half: true },
      { name: "crew_id", label: "Crew member (optional)", type: "select", half: true },
      { name: "signed_on", label: "Signed on", type: "date", half: true },
      { name: "reference", label: "Reference number", type: "text", max: 80, half: true },
      { name: "starts_on", label: "Valid from", type: "date", half: true },
      { name: "expires_on", label: "Expires", type: "date", half: true },
      notes,
    ],
  },
  client: {
    label: "client",
    table: "clients",
    needs: "clients",
    fields: [
      { name: "name", label: "Client or company", type: "text", required: true, max: 120 },
      { name: "contact_person", label: "Contact person", type: "text", max: 120, half: true },
      { name: "source", label: "How they found you", type: "select", options: SOURCES, initial: "other", required: true, half: true },
      { name: "phone", label: "Phone", type: "tel", max: 32, half: true },
      { name: "email", label: "Email", type: "email", max: 200, half: true },
      notes,
    ],
  },
  booking: {
    label: "booking",
    table: "bookings",
    needs: "bookings",
    fields: [
      { name: "room_id", label: "Room", type: "select", required: true },
      { name: "status", label: "Status", type: "select", options: choices("confirmed", "tentative", "cancelled"), initial: "confirmed", required: true, half: true },
      { name: "client_name", label: "Rented by", type: "text", required: true, max: 120, half: true },
      { name: "client_phone", label: "Phone", type: "tel", max: 32, half: true },
      { name: "client_email", label: "Email", type: "email", max: 200, half: true },
      { name: "starts_at", label: "From (GMT)", type: "datetime", required: true, half: true },
      { name: "ends_at", label: "Until (GMT)", type: "datetime", required: true, half: true },
      { name: "purpose", label: "Purpose", type: "text", max: 120 },
      { name: "client_id", label: "Client record (optional)", type: "select" },
      { name: "project_id", label: "Project (optional)", type: "select" },
      notes,
    ],
  },
  project: {
    label: "project",
    table: "projects",
    needs: "projects",
    fields: [
      { name: "name", label: "Project name", type: "text", required: true, max: 120 },
      { name: "client_id", label: "Client", type: "select" },
      { name: "service", label: "Service", type: "select", options: [{ value: "", label: "Not set" }, ...SERVICES], half: true },
      { name: "stage", label: "Stage", type: "select", options: [...STAGES], initial: "lead", required: true, half: true },
      { name: "on_hold", label: "On hold", type: "select", options: [{ value: "false", label: "No" }, { value: "true", label: "Yes" }], initial: "false", required: true, half: true },
      { name: "start_date", label: "Starts", type: "date", half: true },
      { name: "due_date", label: "Due", type: "date", half: true },
      { name: "manager_id", label: "Project manager", type: "select" },
      { name: "description", label: "Brief", type: "textarea", max: 2000 },
      { name: "objectives", label: "Objectives", type: "textarea", max: 2000 },
    ],
  },
  deliverable: {
    label: "deliverable",
    table: "deliverables",
    needs: "work",
    fields: [
      { name: "title", label: "Deliverable", type: "text", required: true, max: 120 },
      { name: "status", label: "Status", type: "select", options: choices("pending", "in_progress", "in_review", "delivered", "approved"), initial: "pending", required: true, half: true },
      { name: "due_date", label: "Due to client", type: "date", half: true },
      { name: "link", label: "Link to the files", type: "url", max: 500 },
      notes,
    ],
  },
  task: {
    label: "task",
    table: "tasks",
    needs: "work",
    fields: [
      { name: "title", label: "Task", type: "text", required: true, max: 120 },
      { name: "status", label: "Status", type: "select", options: choices("todo", "doing", "done"), initial: "todo", required: true, half: true },
      { name: "due_date", label: "Due", type: "date", half: true },
      stageChoice,
      { name: "crew_id", label: "Owner", type: "select", half: true },
      { name: "assignee", label: "Or someone not on the crew list", type: "text", max: 120, half: true },
    ],
  },
  member: {
    label: "team member",
    table: "project_members",
    needs: "projects",
    deleteWithEdit: true,
    fields: [
      { name: "crew_id", label: "Crew member", type: "select", required: true },
      { name: "role", label: "Role on this project", type: "text", max: 80 },
    ],
  },
  projectlink: {
    label: "link",
    table: "project_files",
    needs: "work",
    fields: [
      { name: "title", label: "What it is", type: "text", required: true, max: 160 },
      { name: "link", label: "Link", type: "url", required: true, max: 500 },
      stageChoice,
    ],
  },
  crew: {
    label: "crew member",
    table: "crew",
    needs: "admin",
    fields: [
      { name: "name", label: "Name", type: "text", required: true, max: 120 },
      { name: "job", label: "Role", type: "text", max: 80 },
      { name: "phone", label: "Phone", type: "tel", max: 32, half: true },
      { name: "email", label: "Email", type: "email", max: 200, half: true },
      { name: "active", label: "Available to schedule", type: "select", options: [{ value: "true", label: "Yes" }, { value: "false", label: "No" }], initial: "true", required: true },
    ],
  },
  equipment: {
    label: "equipment",
    table: "equipment",
    needs: "kit",
    fields: [
      { name: "name", label: "Item", type: "text", required: true, max: 120 },
      { name: "category", label: "Category", type: "text", max: 60, half: true },
      { name: "serial", label: "Serial or tag", type: "text", max: 80, half: true },
      { name: "condition", label: "Condition", type: "select", options: choices("available", "maintenance", "retired"), initial: "available", required: true },
      { name: "insurer", label: "Insurer", type: "text", max: 80, half: true },
      { name: "policy_number", label: "Policy number", type: "text", max: 80, half: true },
      { name: "insured_until", label: "Insured until", type: "date", half: true },
      { name: "next_service_on", label: "Next service due", type: "date", half: true },
      { name: "hired_from", label: "Hired from (if not yours)", type: "text", max: 120, half: true },
      { name: "hire_ends_on", label: "Hire ends", type: "date", half: true },
      notes,
    ],
  },
  loan: {
    label: "check-out",
    table: "equipment_loans",
    needs: "equipment",
    fields: [
      { name: "equipment_id", label: "Item", type: "select", required: true },
      { name: "crew_id", label: "Crew member", type: "select", half: true },
      { name: "holder", label: "Or someone else", type: "text", max: 120, half: true },
      { name: "kind", label: "Type", type: "select", options: [{ value: "checkout", label: "Studio use" }, { value: "rental", label: "Rented out" }], initial: "checkout", required: true },
      { name: "out_at", label: "Out from (GMT)", type: "datetime", required: true, half: true },
      { name: "due_at", label: "Due back (GMT)", type: "datetime", required: true, half: true },
      { name: "project_id", label: "Project (optional)", type: "select" },
      { name: "note", label: "Note", type: "text", max: 200 },
    ],
  },
  maintenance: {
    label: "maintenance job",
    table: "maintenance",
    needs: "equipment",
    fields: [
      { name: "equipment_id", label: "Item", type: "select", required: true },
      { name: "kind", label: "Type", type: "select", options: choices("repair", "service", "inspection"), initial: "repair", required: true, half: true },
      { name: "serviced_by", label: "Who is doing it", type: "text", max: 120, half: true },
      { name: "description", label: "What needs doing", type: "textarea", required: true, max: 500 },
      { name: "started_on", label: "Started", type: "date", required: true, half: true },
      { name: "expected_back", label: "Expected back", type: "date", half: true },
      { name: "finished_on", label: "Finished (leave empty while open)", type: "date", half: true },
      { name: "next_due", label: "Next service after this", type: "date", half: true },
    ],
  },
  timeoff: {
    label: "time off",
    table: "crew_time_off",
    needs: "schedule",
    deleteWithEdit: true,
    fields: [
      { name: "crew_id", label: "Crew member", type: "select", required: true },
      { name: "starts_on", label: "From", type: "date", required: true, half: true },
      { name: "ends_on", label: "To (inclusive)", type: "date", required: true, half: true },
      { name: "reason", label: "Reason", type: "select", options: choices("unavailable", "leave", "sick", "other_job"), initial: "unavailable", required: true },
      { name: "note", label: "Note", type: "text", max: 200 },
    ],
  },
  allocation: {
    label: "assignment",
    table: "allocations",
    needs: "schedule",
    fields: [
      { name: "crew_id", label: "Crew member", type: "select" },
      { name: "equipment_id", label: "Equipment", type: "select" },
      { name: "starts_at", label: "From (GMT)", type: "datetime", required: true, half: true },
      { name: "ends_at", label: "Until (GMT)", type: "datetime", required: true, half: true },
      { name: "project_id", label: "Project (optional)", type: "select" },
      { name: "note", label: "What for", type: "text", max: 120 },
    ],
  },
  finance: {
    label: "money entry",
    table: "finance_entries",
    needs: "money",
    deleteWithEdit: true,
    fields: [
      { name: "kind", label: "Type", type: "select", options: FINANCE_KINDS, initial: "income", required: true },
      { name: "amount", label: "Amount", type: "money", required: true, half: true },
      { name: "currency", label: "Currency", type: "select", options: CURRENCIES.map((c) => ({ value: c, label: c })), initial: "SLE", required: true, half: true },
      { name: "entry_date", label: "Date", type: "date", required: true, half: true },
      { name: "category", label: "Category", type: "text", max: 60, half: true },
      { name: "description", label: "Description", type: "text", max: 200 },
      { name: "method", label: "Paid by", type: "text", max: 40 },
      { name: "project_id", label: "Project (optional)", type: "select" },
      { name: "booking_id", label: "Booking (optional)", type: "select" },
    ],
  },
} satisfies Record<string, Entity>;

export type EntityName = keyof typeof ENTITIES;
export const entity = (name: EntityName): Entity => ENTITIES[name];

/** Form values are always strings; "" means "not set". */
export type Values = Record<string, string>;

const PATTERNS: Partial<Record<Field["type"], [RegExp, string]>> = {
  date: [/^\d{4}-\d{2}-\d{2}$/, "Pick a date"],
  datetime: [/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/, "Pick a date and time"],
  money: [/^\d{1,11}(\.\d{1,2})?$/, "Enter a number such as 1500 or 1500.50"],
  email: [/^[^\s@]+@[^\s@]+\.[^\s@]+$/, "Enter a valid email"],
  url: [/^https?:\/\/\S+$/, "Start the link with http:// or https://"],
  image: [/^https?:\/\/\S+$/, "Upload a picture"],
  tel: [/^[+\d][\d\s()+-]{5,}$/, "Enter a valid phone number"],
};

export function schemaFor(name: EntityName) {
  const shape = Object.fromEntries(
    entity(name).fields.map((f) => [
      f.name,
      z
        .string()
        .trim()
        .max(f.max ?? 500, `Keep this under ${f.max ?? 500} characters`)
        .superRefine((v, ctx) => {
          const fail = (message: string) => ctx.addIssue({ code: "custom", message });
          if (!v) {
            if (f.required) fail("This is needed");
            return;
          }
          const rule = PATTERNS[f.type];
          if (rule && !rule[0].test(v)) fail(rule[1]);
          else if (f.type === "money" && Number(v) <= 0) fail("Must be more than zero");
          if (f.options && !f.options.some((o) => o.value === v)) fail("Choose from the list");
          if (f.type === "select" && !f.options && !z.uuid().safeParse(v).success) fail("Choose from the list");
        }),
    ]),
  );

  return z.object(shape).superRefine((v, ctx) => {
    const issue = (path: string, message: string) => ctx.addIssue({ code: "custom", path: [path], message });
    if (v.starts_at && v.ends_at && v.ends_at <= v.starts_at) issue("ends_at", "Must be after the start");
    if (v.start_date && v.due_date && v.due_date < v.start_date) issue("due_date", "Must not be before the start");
    if (v.starts_on && v.ends_on && v.ends_on < v.starts_on) issue("ends_on", "Must not be before the start");
    if (v.out_at && v.due_at && v.due_at <= v.out_at) issue("due_at", "Must be after it goes out");
    if (v.started_on && v.finished_on && v.finished_on < v.started_on) issue("finished_on", "Before it started");
    if (v.started_on && v.expected_back && v.expected_back < v.started_on) issue("expected_back", "Before it started");
    if (name === "agreement" && v.status === "signed" && !v.signed_on) issue("signed_on", "When was it signed?");
    if (v.starts_on && v.expires_on && v.expires_on < v.starts_on) issue("expires_on", "Before it starts");
    if (name === "service" && v.pricing_model !== "quote" && !v.base_price) issue("base_price", "Enter the price, or choose price on request");
    if (name === "portfolio" && v.status === "published") {
      if (v.client_cleared !== "true") issue("client_cleared", "The client must agree first");
      if (!v.image_url) issue("image_url", "A published piece needs a picture");
    }
    if (name === "testimonial" && v.status === "published" && v.consent !== "true") issue("consent", "They must agree first");
    if (name === "loan" && Boolean(v.crew_id) === Boolean(v.holder)) {
      issue("holder", "Choose a crew member or type a name, not both");
    }
    if (name === "allocation" && Boolean(v.crew_id) === Boolean(v.equipment_id)) {
      issue("equipment_id", "Choose a crew member or a piece of equipment, not both");
    }
  });
}

/** Form values → database row. Studio times are GMT. */
export function toRow(name: EntityName, values: Values) {
  return Object.fromEntries(
    entity(name).fields.map((f) => {
      const v = values[f.name] ?? "";
      if (v === "") return [f.name, null];
      if (f.type === "datetime") return [f.name, `${v}:00.000Z`];
      if (f.type === "money") return [f.name, Number(v)];
      if (BOOLEANS.includes(f.name)) return [f.name, v === "true"];
      return [f.name, v];
    }),
  );
}

/** Database row (or nothing) → form values. */
export function toValues(name: EntityName, row: object = {}, preset: Values = {}): Values {
  const data = row as Record<string, unknown>;
  return Object.fromEntries(
    entity(name).fields.map((f) => {
      const v = data[f.name];
      if (v === undefined || v === null) return [f.name, preset[f.name] ?? f.initial ?? ""];
      if (f.type === "datetime") return [f.name, new Date(String(v)).toISOString().slice(0, 16)];
      return [f.name, String(v)];
    }),
  );
}
