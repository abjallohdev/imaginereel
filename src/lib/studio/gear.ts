import { addDays, dayMonth, isoDay } from "./dates";
import type { Equipment, Loan } from "./types";

export type GearState = "available" | "out" | "overdue_return" | "in_repair" | "retired";

/** Where an item is right now. The open check-out, if any, comes with it. */
export function gearState(item: Equipment, loans: Loan[], now: Date) {
  const loan = loans.find((l) => l.equipment_id === item.id && !l.returned_at);
  const state: GearState =
    item.condition === "retired"
      ? "retired"
      : item.condition === "maintenance"
        ? "in_repair"
        : loan
          ? Date.parse(loan.due_at) < now.getTime()
            ? "overdue_return"
            : "out"
          : "available";
  return { state, loan };
}

export type Reminder = { itemId: string; title: string; detail: string; late: boolean };

/** What needs chasing: late returns, servicing, insurance running out and hired kit to give back. */
export function reminders(items: Equipment[], loans: Loan[], now: Date): Reminder[] {
  const today = isoDay(now);
  const within = (days: number) => isoDay(addDays(new Date(`${today}T00:00:00Z`), days));
  const dated = (item: Equipment, date: string | null | undefined, days: number, soon: string, past: string): Reminder[] =>
    date && date <= within(days)
      ? [{ itemId: item.id, title: item.name, detail: `${date < today ? past : soon} ${dayMonth(date)}`, late: date < today }]
      : [];

  return items
    .filter((item) => item.condition !== "retired")
    .flatMap((item) => {
      const { state, loan } = gearState(item, loans, now);
      return [
        ...(state === "overdue_return" && loan
          ? [{ itemId: item.id, title: item.name, detail: `Not returned: was due ${dayMonth(loan.due_at)}`, late: true }]
          : []),
        ...dated(item, item.next_service_on, 14, "Service due", "Service was due"),
        ...dated(item, item.insured_until, 30, "Insurance ends", "Insurance ended"),
        ...dated(item, item.hire_ends_on, 7, "Hire ends", "Hire ended"),
      ];
    })
    .sort((a, b) => Number(b.late) - Number(a.late) || a.title.localeCompare(b.title));
}
