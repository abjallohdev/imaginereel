import type { NextRequest } from "next/server";
import { requireArea } from "@/lib/admin/auth";
import { toCsv } from "@/lib/admin/csv";
import { leadQuery, parseFilters, parseSort, type Lead } from "@/lib/admin/leads";

const CHUNK = 1000;

/** Downloads the enquiries matching the dashboard's current filters. */
export async function GET(request: NextRequest) {
  const search = request.nextUrl.searchParams;
  const { supabase } = await requireArea("leads");
  const params = Object.fromEntries(search);
  const filters = parseFilters(params);
  const sort = parseSort(params);

  const leads: Lead[] = [];
  for (let from = 0; ; from += CHUNK) {
    const { data, error } = await leadQuery(supabase, filters, sort).range(from, from + CHUNK - 1);
    if (error) return new Response("Export failed", { status: 502 });
    leads.push(...(data as Lead[]));
    if (data.length < CHUNK) break;
  }

  return new Response(toCsv(leads), {
    headers: {
      "content-type": "text/csv; charset=utf-8",
      "content-disposition": `attachment; filename="enquiries-${new Date().toISOString().slice(0, 10)}.csv"`,
      "cache-control": "private, no-store",
    },
  });
}
