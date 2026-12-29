/** Turns raw log rows into sentences. */
import { stageLabel } from "@/lib/studio/pipeline";

export const AREAS = [
  { value: "", label: "Everything" },
  { value: "projects", label: "Projects" },
  { value: "clients", label: "Clients" },
  { value: "bookings", label: "Bookings" },
  { value: "equipment_loans", label: "Check-outs" },
  { value: "documents", label: "Billing" },
  { value: "agreements", label: "Contracts" },
  { value: "finance_entries", label: "Money" },
  { value: "leads", label: "Enquiries" },
  { value: "services", label: "Services" },
  { value: "portfolio_items", label: "Portfolio" },
  { value: "testimonials", label: "Testimonials" },
  { value: "staff", label: "Staff" },
  { value: "attendance", label: "Attendance" },
];

export type ActivityEntry = {
  id: number;
  at: string;
  actor_email: string | null;
  action: string;
  area: string;
  label: string | null;
  changes: Record<string, unknown>;
};

const NOUNS: Record<string, string> = {
  finance_entries: "money entry",
  agreements: "contract or release",
  equipment_loans: "check-out",
  maintenance: "maintenance job",
  crew_time_off: "time off",
  documents: "quote or invoice",
  crew_payouts: "payout",
  crew_rates: "crew rate",
  billing_settings: "settings",
  leads: "enquiry",
  portfolio_items: "portfolio piece",
  project_members: "team member",
  project_files: "project file",
  site_content: "page content",
  allocations: "assignment",
  crew: "crew member",
  equipment: "equipment",
  staff: "staff",
};
const VERBS: Record<string, string> = { insert: "Added", update: "Changed", delete: "Deleted" };

const words = (value: string) => value.replace(/_id$/, "").replace(/_/g, " ");

export function describe(entry: ActivityEntry) {
  if (entry.area === "staff" || entry.area === "attendance") {
    return `${entry.area === "staff" ? "Staff" : "Attendance"}: ${entry.action}`;
  }
  const noun = NOUNS[entry.area] ?? entry.area.replace(/s$/, "");
  return `${VERBS[entry.action] ?? entry.action} ${noun}`;
}

const show = (value: unknown) => {
  if (value === null || value === "") return "empty";
  const text = typeof value === "string" ? value : JSON.stringify(value);
  // Record ids mean nothing to a reader.
  if (/^[0-9a-f]{8}-[0-9a-f]{4}-/i.test(text)) return "a record";
  return text.length > 40 ? `${text.slice(0, 40)}…` : text.replace(/_/g, " ");
};

const stage = (value: unknown) => (typeof value === "string" ? stageLabel(value) : show(value));

/** "stage: Enquiry → Quotation · phone changed" */
export function detail(changes: Record<string, unknown>) {
  return Object.entries(changes ?? {})
    .map(([field, value]) =>
      Array.isArray(value)
        ? field === "stage"
          ? `stage: ${stage(value[0])} → ${stage(value[1])}`
          : `${words(field)}: ${show(value[0])} → ${show(value[1])}`
        : `${words(field)} changed`,
    )
    .join(" · ");
}
