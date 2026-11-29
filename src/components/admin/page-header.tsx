import type { ReactNode } from "react";
import { Separator } from "@/components/ui/separator";
import { SidebarTrigger } from "@/components/ui/sidebar";
import { Crumbs } from "./crumbs";
import { ThemeToggle } from "./theme-toggle";

type Crumb = { label: string; href?: string };

/** Sticky top bar (sidebar toggle and breadcrumbs) followed by the page title row. */
export function PageHeader({
  crumbs,
  title,
  description,
  actions,
}: {
  crumbs: Crumb[];
  title: string;
  description?: ReactNode;
  actions?: ReactNode;
}) {
  return (
    <>
      <header className="sticky top-0 z-10 flex h-14 shrink-0 items-center gap-2 border-b bg-background/85 px-4 backdrop-blur md:px-6">
        <SidebarTrigger className="-ml-1" />
        <Separator orientation="vertical" className="mr-2 h-4! self-center!" />
        <Crumbs leaf={crumbs[crumbs.length - 1]?.label ?? title} />
        <ThemeToggle className="ml-auto shrink-0" />
      </header>
      <div className="flex flex-wrap items-end justify-between gap-3 px-4 pt-6 md:px-6">
        <div className="min-w-0">
          <h1 className="text-2xl font-semibold tracking-tight break-words">{title}</h1>
          {description ? <p className="mt-1 text-sm text-muted-foreground">{description}</p> : null}
        </div>
        {actions ? <div className="flex flex-wrap gap-2">{actions}</div> : null}
      </div>
    </>
  );
}
