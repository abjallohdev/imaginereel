import { UNDERWAY } from "./pipeline";
import { addDays, dayMonth, isoDay } from "./dates";
import type { Project } from "./types";

export const AGREEMENT_TYPES = [
  { value: "client_contract", label: "Client contract" },
  { value: "crew_contract", label: "Crew contract" },
  { value: "talent_release", label: "Talent release" },
  { value: "location_release", label: "Location release" },
  { value: "location_permit", label: "Location permit" },
  { value: "music_license", label: "Music licence" },
  { value: "nda", label: "Non-disclosure (NDA)" },
  { value: "insurance", label: "Insurance certificate" },
  { value: "other", label: "Other" },
];
/** What staff may see and manage; the database enforces the same list. */
export const ON_SET_TYPES = ["talent_release", "location_release", "location_permit", "music_license"];

export const AGREEMENT_STATUSES = [
  { value: "needed", label: "Needed (missing)" },
  { value: "draft", label: "Drafted" },
  { value: "sent", label: "Sent" },
  { value: "signed", label: "Signed / in place" },
  { value: "cancelled", label: "Cancelled" },
];

export const typeLabel = (value: string) => AGREEMENT_TYPES.find((t) => t.value === value)?.label ?? value;

export type Agreement = {
  id: string;
  type: string;
  title: string;
  party: string | null;
  client_id: string | null;
  crew_id: string | null;
  project_id: string | null;
  status: "needed" | "draft" | "sent" | "signed" | "cancelled";
  signed_on: string | null;
  starts_on: string | null;
  expires_on: string | null;
  reference: string | null;
  notes: string | null;
  file_path: string | null;
  file_name: string | null;
};

/** Days of warning before something runs out. */
export const WARN_DAYS = 30;

export type Standing = "missing" | "draft" | "sent" | "signed" | "expiring" | "expired" | "cancelled";

export function agreementStanding(a: Pick<Agreement, "status" | "expires_on">, today: string): Standing {
  if (a.status === "cancelled") return "cancelled";
  if (a.expires_on && a.expires_on < today) return "expired";
  if (a.status === "needed") return "missing";
  if (a.status !== "signed") return a.status;
  const warnFrom = isoDay(addDays(new Date(`${today}T00:00:00Z`), WARN_DAYS));
  return a.expires_on && a.expires_on <= warnFrom ? "expiring" : "signed";
}

/**
 * What needs chasing: anything expired or running out, and paperwork still unsigned on a job
 * that has been booked or is already being made.
 */
export function legalReminders(rows: Agreement[], projects: Pick<Project, "id" | "name" | "stage">[], today: string) {
  const projectById = new Map(projects.map((p) => [p.id, p]));
  return rows
    .flatMap((a) => {
      const standing = agreementStanding(a, today);
      const project = a.project_id ? projectById.get(a.project_id) : undefined;
      if (project?.stage === "lost" || standing === "cancelled") return [];
      if (standing === "expired") return [{ id: a.id, title: a.title, detail: `Expired ${dayMonth(a.expires_on!)}`, late: true }];
      if (standing === "expiring") return [{ id: a.id, title: a.title, detail: `Expires ${dayMonth(a.expires_on!)}`, late: false }];
      const underway = project && UNDERWAY.includes(project.stage);
      if (underway && standing !== "signed") {
        return [{ id: a.id, title: a.title, detail: `Not signed yet · ${project.name}`, late: true }];
      }
      return [];
    })
    .sort((x, y) => Number(y.late) - Number(x.late) || x.title.localeCompare(y.title));
}
