import { DAY } from "@/lib/studio/dates";
import type { Allocation } from "@/lib/studio/types";
import type { CrewRate } from "./types";

/** What an assignment is worth at someone's rate: whole days touched, or hours to the quarter. */
export function priceAssignment(a: Pick<Allocation, "starts_at" | "ends_at">, rate: CrewRate) {
  const start = Date.parse(a.starts_at);
  const end = Date.parse(a.ends_at);
  const quantity =
    rate.unit === "day"
      ? // Ending exactly at midnight doesn't start another day.
        Math.floor((end - 1) / DAY) - Math.floor(start / DAY) + 1
      : Math.round((end - start) / 900_000) / 4;
  return { quantity, amount: Math.round(quantity * Number(rate.rate) * 100) / 100 };
}
