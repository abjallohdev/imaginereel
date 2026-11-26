import type { Project } from "./types";

/** The path a job takes, in order. "lost" is the way out. */
export const STAGES = [
  // The stored values "lead", "quote" and "booked" predate these names.
  { value: "lead", label: "Enquiry" },
  { value: "quote", label: "Quotation" },
  { value: "booked", label: "Approved" },
  { value: "preproduction", label: "Pre-production" },
  { value: "production", label: "Production" },
  { value: "post", label: "Post-production" },
  { value: "review", label: "Client review" },
  { value: "delivered", label: "Delivered" },
  { value: "paid", label: "Paid" },
  { value: "lost", label: "Lost" },
] as const;

export type Stage = (typeof STAGES)[number]["value"];
export const isStage = (value: unknown): value is Stage => STAGES.some((s) => s.value === value);
export const stageLabel = (value: string) => STAGES.find((s) => s.value === value)?.label ?? value;
export const stageRank = (value: string) => STAGES.findIndex((s) => s.value === value);

/** The stages that can hold tasks and files. */
export const WORK_STAGES = STAGES.filter((s) => s.value !== "paid" && s.value !== "lost");
/** Agreed and not yet closed off, or already handed over. */
export const UNDERWAY: readonly string[] = ["booked", "preproduction", "production", "post", "review", "delivered"];

export const SERVICES = [
  { value: "film", label: "Film & video" },
  { value: "audio", label: "Audio & podcasts" },
  { value: "photography", label: "Photography & content" },
  { value: "space_hire", label: "Space hire" },
  { value: "other", label: "Other" },
];

export const SOURCES = [
  { value: "website", label: "Website" },
  { value: "referral", label: "Referral" },
  { value: "social_media", label: "Social media" },
  { value: "event", label: "Event" },
  { value: "walk_in", label: "Walk-in" },
  { value: "repeat", label: "Repeat client" },
  { value: "other", label: "Other" },
];
export const sourceLabel = (value: string) => SOURCES.find((s) => s.value === value)?.label ?? value;

/** The client said yes: anything from approved onwards. */
export const isWon = (p: Pick<Project, "stage">) =>
  p.stage === "paid" || UNDERWAY.includes(p.stage);

/** Won as a share of the jobs that have been decided, or null before any have. */
export function winRate(projects: Pick<Project, "stage">[]) {
  const won = projects.filter(isWon).length;
  const decided = won + projects.filter((p) => p.stage === "lost").length;
  return decided ? Math.round((won / decided) * 100) : null;
}
