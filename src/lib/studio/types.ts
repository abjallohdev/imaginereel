import type { Currency } from "./entities";
import type { Stage } from "./pipeline";

export type Room = { id: string; name: string; active: boolean; notes: string | null };
export type Client = {
  id: string;
  created_at: string;
  name: string;
  contact_person: string | null;
  email: string | null;
  phone: string | null;
  source: string;
  notes: string | null;
};
export type Booking = {
  id: string;
  client_id: string | null;
  room_id: string;
  client_name: string;
  client_phone: string | null;
  client_email: string | null;
  purpose: string | null;
  starts_at: string;
  ends_at: string;
  status: "confirmed" | "tentative" | "cancelled";
  project_id: string | null;
  notes: string | null;
};
export type Project = {
  id: string;
  name: string;
  client_id: string | null;
  service: string | null;
  stage: Stage;
  on_hold: boolean;
  start_date: string | null;
  due_date: string | null;
  description: string | null;
  /** Added by 010-production.sql. */
  reference?: string | null;
  objectives?: string | null;
  manager_id?: string | null;
};
export type ProjectMember = { id: string; project_id: string; crew_id: string; role: string | null };
export type ProjectFile = {
  id: string;
  created_at: string;
  project_id: string;
  stage: string | null;
  title: string;
  link: string | null;
  file_path: string | null;
  file_name: string | null;
  uploaded_by: string | null;
};
export type Deliverable = {
  id: string;
  project_id: string;
  title: string;
  due_date: string | null;
  status: "pending" | "in_progress" | "in_review" | "delivered" | "approved";
  link: string | null;
  notes: string | null;
};
export type Task = {
  id: string;
  project_id: string;
  title: string;
  assignee: string | null;
  due_date: string | null;
  status: "todo" | "doing" | "done";
  stage?: string | null;
  crew_id?: string | null;
};
export type Crew = { id: string; name: string; job: string | null; phone: string | null; email: string | null; active: boolean };
export type Equipment = {
  id: string;
  name: string;
  category: string | null;
  serial: string | null;
  condition: "available" | "maintenance" | "retired";
  insurer?: string | null;
  policy_number?: string | null;
  insured_until?: string | null;
  next_service_on?: string | null;
  hired_from?: string | null;
  hire_ends_on?: string | null;
  notes: string | null;
};
export type Allocation = {
  id: string;
  crew_id: string | null;
  equipment_id: string | null;
  project_id: string | null;
  starts_at: string;
  ends_at: string;
  note: string | null;
};
export type FinanceEntry = {
  id: string;
  kind: "budget" | "agreed" | "income" | "expense";
  amount: number | string;
  currency: Currency;
  entry_date: string;
  category: string | null;
  description: string | null;
  project_id: string | null;
  booking_id: string | null;
  invoice_id?: string | null;
  method?: string | null;
  receipt_number?: string | null;
  receipt_path?: string | null;
};
export type Loan = {
  id: string;
  equipment_id: string;
  crew_id: string | null;
  holder: string | null;
  kind: "checkout" | "rental";
  out_at: string;
  due_at: string;
  returned_at: string | null;
  return_note: string | null;
  project_id: string | null;
  note: string | null;
};
export type Maintenance = {
  id: string;
  equipment_id: string;
  kind: "repair" | "service" | "inspection";
  description: string;
  started_on: string;
  expected_back: string | null;
  finished_on: string | null;
  serviced_by: string | null;
  next_due: string | null;
};
export type TimeOff = {
  id: string;
  crew_id: string;
  starts_on: string;
  ends_on: string;
  reason: "unavailable" | "leave" | "sick" | "other_job";
  note: string | null;
};
