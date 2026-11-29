import type { ReactNode } from "react";
import { Badge } from "@/components/ui/badge";

const TONE: Record<string, string> = {
  confirmed: "bg-emerald-100 text-emerald-900 dark:bg-emerald-400/15 dark:text-emerald-300",
  completed: "bg-emerald-100 text-emerald-900 dark:bg-emerald-400/15 dark:text-emerald-300",
  approved: "bg-emerald-100 text-emerald-900 dark:bg-emerald-400/15 dark:text-emerald-300",
  done: "bg-emerald-100 text-emerald-900 dark:bg-emerald-400/15 dark:text-emerald-300",
  available: "bg-emerald-100 text-emerald-900 dark:bg-emerald-400/15 dark:text-emerald-300",
  lead: "bg-muted text-foreground",
  quote: "bg-amber-100 text-amber-900 dark:bg-amber-400/15 dark:text-amber-300",
  booked: "bg-sky-100 text-sky-900 dark:bg-sky-400/15 dark:text-sky-300",
  preproduction: "bg-sky-100 text-sky-900 dark:bg-sky-400/15 dark:text-sky-300",
  review: "bg-amber-100 text-amber-900 dark:bg-amber-400/15 dark:text-amber-300",
  production: "bg-sky-100 text-sky-900 dark:bg-sky-400/15 dark:text-sky-300",
  post: "bg-sky-100 text-sky-900 dark:bg-sky-400/15 dark:text-sky-300",
  paid: "bg-emerald-100 text-emerald-900 dark:bg-emerald-400/15 dark:text-emerald-300",
  sent: "bg-sky-100 text-sky-900 dark:bg-sky-400/15 dark:text-sky-300",
  accepted: "bg-emerald-100 text-emerald-900 dark:bg-emerald-400/15 dark:text-emerald-300",
  part_paid: "bg-amber-100 text-amber-900 dark:bg-amber-400/15 dark:text-amber-300",
  overdue: "bg-rose-100 text-rose-900 dark:bg-rose-400/15 dark:text-rose-300",
  expired: "bg-rose-100 text-rose-900 dark:bg-rose-400/15 dark:text-rose-300",
  pending: "bg-amber-100 text-amber-900 dark:bg-amber-400/15 dark:text-amber-300",
  out: "bg-sky-100 text-sky-900 dark:bg-sky-400/15 dark:text-sky-300",
  in_repair: "bg-amber-100 text-amber-900 dark:bg-amber-400/15 dark:text-amber-300",
  overdue_return: "bg-rose-100 text-rose-900 dark:bg-rose-400/15 dark:text-rose-300",
  signed: "bg-emerald-100 text-emerald-900 dark:bg-emerald-400/15 dark:text-emerald-300",
  expiring: "bg-amber-100 text-amber-900 dark:bg-amber-400/15 dark:text-amber-300",
  missing: "bg-rose-100 text-rose-900 dark:bg-rose-400/15 dark:text-rose-300",
  tentative: "bg-amber-100 text-amber-900 dark:bg-amber-400/15 dark:text-amber-300",
  planning: "bg-amber-100 text-amber-900 dark:bg-amber-400/15 dark:text-amber-300",
  in_review: "bg-amber-100 text-amber-900 dark:bg-amber-400/15 dark:text-amber-300",
  maintenance: "bg-amber-100 text-amber-900 dark:bg-amber-400/15 dark:text-amber-300",
  active: "bg-sky-100 text-sky-900 dark:bg-sky-400/15 dark:text-sky-300",
  doing: "bg-sky-100 text-sky-900 dark:bg-sky-400/15 dark:text-sky-300",
  in_progress: "bg-sky-100 text-sky-900 dark:bg-sky-400/15 dark:text-sky-300",
  delivered: "bg-sky-100 text-sky-900 dark:bg-sky-400/15 dark:text-sky-300",
};

export const words = (value: string) => value.replace(/_/g, " ").replace(/^./, (c) => c.toUpperCase());

/** `value` picks the colour; `label` replaces the words when the stored value isn’t the name. */
export function Tag({ value, label }: { value: string; label?: string }) {
  return (
    <Badge variant="secondary" className={TONE[value] ?? "bg-muted text-muted-foreground"}>
      {label ?? words(value)}
    </Badge>
  );
}

/** Nothing to show yet. `action` is the button that gets the person started. */
export function Empty({ children, action }: { children: ReactNode; action?: ReactNode }) {
  return (
    <div className="grid justify-items-center gap-3 py-8 text-center text-sm text-muted-foreground">
      <p>{children}</p>
      {action}
    </div>
  );
}

export function SetupNotice() {
  return (
    <p className="m-4 rounded-lg border bg-card p-6 md:m-6">
      The studio tables aren’t set up yet. Run <code>supabase/003-studio.sql</code> and then{" "}
      <code>supabase/005-crm.sql</code> in the Supabase SQL editor, then reload.
    </p>
  );
}
