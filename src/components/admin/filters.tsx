"use client";

import { Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { INTENT_LABELS } from "@/lib/admin/leads";

const TYPES = [{ value: "all", label: "All types" }].concat(
  Object.entries(INTENT_LABELS).map(([value, label]) => ({ value, label })),
);

/** A plain GET form, so the filters live in the address bar and work with Back. */
export function Filters({
  q,
  intent,
  status,
  sort,
}: {
  q: string;
  intent: string;
  status: string;
  sort: { id: string; desc: boolean } | null;
}) {
  return (
    <form action="/admin/enquiries" className="flex flex-1 flex-wrap gap-2">
      {status ? <input type="hidden" name="status" value={status} /> : null}
      {sort ? (
        <>
          <input type="hidden" name="sort" value={sort.id} />
          <input type="hidden" name="dir" value={sort.desc ? "desc" : "asc"} />
        </>
      ) : null}
      <div className="relative min-w-52 flex-1">
        <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input name="q" defaultValue={q} placeholder="Search name, email or phone" aria-label="Search" className="pl-8" />
      </div>
      <Select name="intent" items={TYPES} defaultValue={intent || "all"}>
        <SelectTrigger aria-label="Type" className="w-44">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {TYPES.map((t) => (
            <SelectItem key={t.value} value={t.value}>
              {t.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      <Button type="submit" variant="outline">
        Search
      </Button>
    </form>
  );
}
