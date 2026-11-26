"use client";

import Link from "next/link";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";

/**
 * The dashboard's one tab style (shadcn "line"). Each tab is a link, so the choice lives in
 * the address: it can be bookmarked and works with the Back button.
 */
export function LinkTabs({
  label,
  value,
  items,
}: {
  label: string;
  value: string;
  items: { value: string; label: string; href: string }[];
}) {
  return (
    // Scrolls sideways when there are more tabs than fit; the padding keeps the underline visible.
    <Tabs value={value} className="max-w-full overflow-x-auto pb-1.5">
      <TabsList variant="line" aria-label={label}>
        {items.map((item) => (
          <TabsTrigger
            key={item.value}
            value={item.value}
            nativeButton={false}
            render={<Link href={item.href} scroll={false} />}
          >
            {item.label}
          </TabsTrigger>
        ))}
      </TabsList>
    </Tabs>
  );
}
