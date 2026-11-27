import type { NextRequest } from "next/server";
import { requireArea } from "@/lib/admin/auth";
import { csvRows } from "@/lib/admin/csv";
import { readAll } from "@/lib/studio/data";
import type { FinanceEntry, Project } from "@/lib/studio/types";

/** All money entries for a year, for the accountant. */
export async function GET(request: NextRequest) {
  const year = request.nextUrl.searchParams.get("year") ?? "";
  if (!/^\d{4}$/.test(year)) return new Response("Bad year", { status: 400 });
  const { supabase } = await requireArea("money");

  const [finance, projects] = await Promise.all([
    readAll<FinanceEntry>(supabase, "finance_entries", "entry_date", (q) =>
      q.gte("entry_date", `${year}-01-01`).lte("entry_date", `${year}-12-31`),
    ),
    readAll<Project>(supabase, "projects", "name"),
  ]);
  if (finance.failed) return new Response("Export failed", { status: 502 });
  const projectName = new Map(projects.rows.map((p) => [p.id, p.name]));

  const body = csvRows(
    ["date", "type", "currency", "amount", "category", "description", "project"],
    finance.rows.map((e) => [e.entry_date, e.kind, e.currency, e.amount, e.category, e.description, e.project_id ? projectName.get(e.project_id) : ""]),
  );

  return new Response(body, {
    headers: {
      "content-type": "text/csv; charset=utf-8",
      "content-disposition": `attachment; filename="finance-${year}.csv"`,
      "cache-control": "private, no-store",
    },
  });
}
