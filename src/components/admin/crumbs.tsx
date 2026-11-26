"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Fragment } from "react";
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
import { findNav } from "@/lib/admin/nav";

/**
 * Group › page › detail, following the sidebar. The page only has to name the detail (the last of
 * its crumbs); anything outside the map (the account page) shows that name alone.
 */
export function Crumbs({ leaf }: { leaf: string }) {
  const pathname = usePathname();
  const found = findNav(pathname);
  const trail: { label: string; href?: string; group?: boolean }[] = [];

  if (found) {
    const deeper = pathname !== found.item.href;
    if (found.group.label) trail.push({ label: found.group.label, group: true });
    trail.push({ label: found.item.label, href: deeper ? found.item.href : undefined });
    if (deeper) trail.push({ label: leaf });
  } else {
    trail.push({ label: leaf });
  }

  return (
    <Breadcrumb className="min-w-0">
      <BreadcrumbList className="flex-nowrap">
        {trail.map((c, i) => {
          // On a phone there's only room for the page itself.
          const hide = i < trail.length - 1 ? "hidden sm:inline-flex" : "";
          return (
            <Fragment key={`${i}-${c.label}`}>
              {i > 0 ? <BreadcrumbSeparator className="hidden sm:block" /> : null}
              <BreadcrumbItem className={`min-w-0 ${hide}`}>
                {c.href ? (
                  <BreadcrumbLink render={<Link href={c.href} />}>{c.label}</BreadcrumbLink>
                ) : c.group ? (
                  <span>{c.label}</span>
                ) : (
                  <BreadcrumbPage className="truncate">{c.label}</BreadcrumbPage>
                )}
              </BreadcrumbItem>
            </Fragment>
          );
        })}
      </BreadcrumbList>
    </Breadcrumb>
  );
}
