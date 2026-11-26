import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";

const CHUNK = 1000;

type Query = ReturnType<ReturnType<SupabaseClient["from"]>["select"]>;

/** Reads every matching row (PostgREST returns at most 1000 at a time). */
export async function readAll<T>(
  supabase: SupabaseClient,
  table: string,
  order: string,
  refine: (q: Query) => Query = (q) => q,
): Promise<{ rows: T[]; failed: boolean }> {
  const rows: T[] = [];
  for (let from = 0; ; from += CHUNK) {
    const { data, error } = await refine(supabase.from(table).select("*"))
      .order(order)
      .order("id")
      .range(from, from + CHUNK - 1);
    if (error) return { rows, failed: true };
    rows.push(...(data as T[]));
    if (data.length < CHUNK) return { rows, failed: false };
  }
}
