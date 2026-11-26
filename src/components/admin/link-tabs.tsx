"use client";

import Link from "next/link";
import { Tabs as TabsPrimitive } from "@base-ui/react/tabs";
import { useState } from "react";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";

type Item = { value: string; label: string; href: string };

type Hover = { left: number; width: number; visible: boolean; glide: boolean };

/**
 * The dashboard's one tab style: shadcn "line" tabs with Vercel-like motion. The underline
 * slides to the chosen tab and a soft highlight follows the pointer. Each tab is a link, so the
 * choice lives in the address: it can be bookmarked and works with the Back button.
 */
export function LinkTabs({ label, value, items }: { label: string; value: string; items: Item[] }) {
  // Move the underline on click, without waiting for the server to answer.
  const [selected, setSelected] = useState(value);
  const [fromServer, setFromServer] = useState(value);
  if (value !== fromServer) {
    // Back, forward or a finished navigation: the address wins.
    setFromServer(value);
    setSelected(value);
  }

  const [hover, setHover] = useState<Hover>({ left: 0, width: 0, visible: false, glide: false });
  const follow = (tab: HTMLElement) =>
    setHover((previous) => ({
      left: tab.offsetLeft,
      width: tab.offsetWidth,
      visible: true,
      // Appear in place the first time; only glide between neighbouring tabs.
      glide: previous.visible,
    }));
  const hide = () => setHover((previous) => ({ ...previous, visible: false }));

  return (
    // Scrolls sideways when there are more tabs than fit.
    <Tabs value={selected} className="w-full max-w-full overflow-x-auto overflow-y-hidden border-b">
      <TabsList
        variant="line"
        aria-label={label}
        className="relative h-auto! gap-0 p-0 pb-1.5"
        onPointerLeave={hide}
        onBlur={(e) => !e.currentTarget.contains(e.relatedTarget) && hide()}
      >
        <span
          aria-hidden="true"
          data-slot="tabs-hover"
          className={`pointer-events-none absolute top-0 left-0 h-8 rounded-md bg-foreground/[0.07] ease-out motion-reduce:transition-none ${
            hover.glide ? "transition-[transform,width,opacity] duration-200" : "transition-opacity duration-150"
          } ${hover.visible ? "opacity-100" : "opacity-0"}`}
          style={{ width: hover.width, transform: `translateX(${hover.left}px)` }}
        />
        {items.map((item) => (
          <TabsTrigger
            key={item.value}
            value={item.value}
            nativeButton={false}
            render={<Link href={item.href} scroll={false} />}
            onClick={(e) => {
              // Opening in a new tab or window leaves this one where it is.
              if (!(e.metaKey || e.ctrlKey || e.shiftKey)) setSelected(item.value);
            }}
            onPointerEnter={(e) => follow(e.currentTarget as HTMLElement)}
            onFocus={(e) => follow(e.currentTarget as HTMLElement)}
            // The built-in underline is replaced by the sliding one below.
            className="z-10 h-8! flex-none border-0 px-3 after:hidden"
          >
            {item.label}
          </TabsTrigger>
        ))}
        <TabsPrimitive.Indicator
          renderBeforeHydration
          data-slot="tabs-indicator"
          className="absolute bottom-0 left-0 h-0.5 w-(--active-tab-width) translate-x-(--active-tab-left) rounded-full bg-foreground transition-[translate,width] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none"
        />
      </TabsList>
    </Tabs>
  );
}
