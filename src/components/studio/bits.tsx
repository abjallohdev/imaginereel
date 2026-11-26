import type { ReactNode } from "react";
import { Badge } from "@/components/ui/badge";

const TONE: Record<string, string> = {
  confirmed: "bg-emerald-100 text-emerald-900",
  completed: "bg-emerald-100 text-emerald-900",
  approved: "bg-emerald-100 text-emerald-900",
  done: "bg-emerald-100 text-emerald-900",
  available: "bg-emerald-100 text-emerald-900",
  tentative: "bg-amber-100 text-amber-900",
  planning: "bg-amber-100 text-amber-900",
  in_review: "bg-amber-100 text-amber-900",
  maintenance: "bg-amber-100 text-amber-900",
  active: "bg-sky-100 text-sky-900",
  doing: "bg-sky-100 text-sky-900",
  in_progress: "bg-sky-100 text-sky-900",
  delivered: "bg-sky-100 text-sky-900",
};

export const words = (value: string) => value.replace(/_/g, " ").replace(/^./, (c) => c.toUpperCase());

export function Tag({ value }: { value: string }) {
  return (
    <Badge variant="secondary" className={TONE[value] ?? "bg-muted text-muted-foreground"}>
      {words(value)}
    </Badge>
  );
}

export function Empty({ children }: { children: ReactNode }) {
  return <p className="py-8 text-center text-sm text-muted-foreground">{children}</p>;
}

export function SetupNotice() {
  return (
    <p className="m-4 rounded-lg border bg-card p-6 md:m-6">
      The studio tables aren’t set up yet. Run <code>supabase/003-studio.sql</code> in the Supabase SQL editor,
      then reload.
    </p>
  );
}
