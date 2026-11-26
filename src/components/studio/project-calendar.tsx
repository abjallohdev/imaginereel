import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { dayName, isoDay, monthGrid, monthName } from "@/lib/studio/dates";

export type Milestone = { date: string; label: string; projectId: string; kind: "start" | "due" | "deliverable" };

const STYLE = {
  start: "bg-sky-100 text-sky-900 dark:bg-sky-400/15 dark:text-sky-300",
  due: "bg-primary text-primary-foreground",
  deliverable: "bg-amber-100 text-amber-900 dark:bg-amber-400/15 dark:text-amber-300",
};
const NAME = { start: "Starts", due: "Project due", deliverable: "Deliverable due" };

/** Project start and due dates and deliverable deadlines, by month. */
export function ProjectCalendar({ month, today, milestones }: { month: string; today: string; milestones: Milestone[] }) {
  const [year, m] = month.split("-").map(Number);
  const grid = monthGrid(year, m - 1);
  const shift = (by: number) =>
    `/admin/projects?view=calendar&month=${isoDay(new Date(Date.UTC(year, m - 1 + by, 1))).slice(0, 7)}`;
  const inMonth = milestones.filter((item) => item.date.startsWith(month)).sort((a, b) => a.date.localeCompare(b.date));

  return (
    <Card className="min-w-0">
      <CardHeader className="flex flex-row items-center justify-between gap-2">
        <Link href={shift(-1)} aria-label="Previous month" className={buttonVariants({ variant: "outline", size: "icon" })}>
          <ChevronLeft />
        </Link>
        <CardTitle className="text-lg">{monthName(grid.days[7])}</CardTitle>
        <Link href={shift(1)} aria-label="Next month" className={buttonVariants({ variant: "outline", size: "icon" })}>
          <ChevronRight />
        </Link>
      </CardHeader>
      <CardContent className="grid gap-4">
        <div className="hidden grid-cols-7 gap-px overflow-hidden rounded-lg border bg-border text-xs md:grid">
          {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((d) => (
            <div key={d} className="bg-muted py-2 text-center font-medium text-muted-foreground">
              {d}
            </div>
          ))}
          {grid.days.map((date) => {
            const iso = isoDay(date);
            return (
              <div key={iso} className={`flex min-h-24 min-w-0 flex-col gap-1 bg-card p-1.5 ${iso.startsWith(month) ? "" : "opacity-45"}`}>
                <span className={`self-start rounded-full px-1.5 font-medium ${iso === today ? "bg-primary text-primary-foreground" : ""}`}>
                  {date.getUTCDate()}
                </span>
                {milestones
                  .filter((item) => item.date === iso)
                  .map((item) => (
                    <Link
                      key={`${item.kind}-${item.projectId}-${item.label}`}
                      href={`/admin/projects/${item.projectId}`}
                      title={`${NAME[item.kind]}: ${item.label}`}
                      className={`truncate rounded px-1 ${STYLE[item.kind]}`}
                    >
                      {item.label}
                    </Link>
                  ))}
              </div>
            );
          })}
        </div>

        {/* Phones get the month as a list. */}
        <ul className="divide-y md:hidden">
          {inMonth.length === 0 ? <li className="py-6 text-center text-sm text-muted-foreground">Nothing this month.</li> : null}
          {inMonth.map((item) => (
            <li key={`${item.date}-${item.kind}-${item.projectId}-${item.label}`}>
              <Link href={`/admin/projects/${item.projectId}`} className="grid gap-0.5 py-2.5">
                <span className="font-medium">{item.label}</span>
                <span className="text-xs text-muted-foreground">
                  {NAME[item.kind]} · {dayName(`${item.date}T00:00:00Z`)}
                </span>
              </Link>
            </li>
          ))}
        </ul>

        <p className="flex flex-wrap gap-4 text-xs text-muted-foreground">
          {(["start", "due", "deliverable"] as const).map((kind) => (
            <span key={kind} className="flex items-center gap-1.5">
              <i className={`size-3 rounded-sm ${STYLE[kind]}`} />
              {NAME[kind]}
            </span>
          ))}
        </p>
      </CardContent>
    </Card>
  );
}
