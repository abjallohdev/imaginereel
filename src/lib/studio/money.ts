import type { Currency } from "./entities";
import type { FinanceEntry } from "./types";

/** Whole amounts show no decimals; anything else shows two. */
export const money = (amount: number, currency: Currency) => {
  const digits = Number.isInteger(amount) ? 0 : 2;
  const text = new Intl.NumberFormat("en-GB", { minimumFractionDigits: digits, maximumFractionDigits: digits }).format(amount);
  return `${currency} ${text}`;
};

/** Work in cents so long columns of decimals add up exactly. */
const cents = (e: FinanceEntry) => Math.round(Number(e.amount) * 100);

export type Totals = {
  agreed: number;
  received: number;
  /** Still owed on agreed fees, worked out per project or booking. */
  outstanding: number;
  budget: number;
  spent: number;
  /** Money received less money spent. */
  net: number;
};

export function totals(entries: FinanceEntry[]): Totals {
  const sum = { agreed: 0, income: 0, budget: 0, expense: 0 };
  const owed = new Map<string, number>();
  for (const e of entries) {
    sum[e.kind] += cents(e);
    // A payment settles the fee of the same project or booking, never someone else's.
    const key = e.project_id ?? e.booking_id;
    if (key && (e.kind === "agreed" || e.kind === "income")) {
      owed.set(key, (owed.get(key) ?? 0) + (e.kind === "agreed" ? cents(e) : -cents(e)));
    }
  }
  const outstanding = [...owed.values()].reduce((total, v) => total + Math.max(0, v), 0);
  return {
    agreed: sum.agreed / 100,
    received: sum.income / 100,
    outstanding: outstanding / 100,
    budget: sum.budget / 100,
    spent: sum.expense / 100,
    net: (sum.income - sum.expense) / 100,
  };
}

/** Received and spent for each month of a year. */
export function byMonth(entries: FinanceEntry[], year: number) {
  return Array.from({ length: 12 }, (_, month) => {
    const key = `${year}-${String(month + 1).padStart(2, "0")}`;
    const t = totals(entries.filter((e) => e.entry_date.startsWith(key)));
    return { month, received: t.received, spent: t.spent };
  });
}
