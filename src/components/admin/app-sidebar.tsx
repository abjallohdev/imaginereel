"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useSyncExternalStore } from "react";
import { ChevronDown, ChevronsUpDown, ExternalLink, KeyRound, LogOut } from "lucide-react";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuBadge,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarRail,
  useSidebar,
} from "@/components/ui/sidebar";
import { signOut } from "@/lib/admin/actions";
import { findNav, navFor } from "@/lib/admin/nav";
import { roleLabel, type Role } from "@/lib/admin/permissions";
import { SITE } from "@/lib/content";

export async function signOutAndLeave() {
  await signOut();
  // A full load, so no enquiry data or old redirects survive in the browser.
  window.location.replace("/admin/login");
}

/** Groups open until someone says otherwise; the rest open when the page you're on is in them. */
const OPEN_AT_FIRST = ["Work", "Schedule"];

// Which groups this person opened or closed, remembered in their browser.
const MENU_KEY = "admin-menu";
const watchers = new Set<() => void>();
const subscribe = (onChange: () => void) => {
  watchers.add(onChange);
  return () => void watchers.delete(onChange);
};
let unsaved = "{}"; // For browsers that refuse storage.
const readMenu = () => {
  try {
    return localStorage.getItem(MENU_KEY) ?? unsaved;
  } catch {
    return unsaved;
  }
};
function writeMenu(next: Record<string, boolean>) {
  unsaved = JSON.stringify(next);
  try {
    localStorage.setItem(MENU_KEY, unsaved);
  } catch {}
  watchers.forEach((notify) => notify());
}
function parseMenu(text: string): Record<string, boolean> {
  try {
    return JSON.parse(text) ?? {};
  } catch {
    return {};
  }
}

export function AppSidebar({ email, newCount, role }: { email: string; newCount: number; role: Role }) {
  const current = findNav(usePathname())?.item.href;
  const { setOpenMobile, state, isMobile } = useSidebar();
  // Narrowed to icons there are no headings to click, so everything shows.
  const iconsOnly = state === "collapsed" && !isMobile;
  const chosen = parseMenu(useSyncExternalStore(subscribe, readMenu, () => "{}"));
  const close = () => setOpenMobile(false);

  return (
    <Sidebar collapsible="icon">
      <SidebarHeader>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton size="lg" render={<Link href="/admin" onClick={close} />}>
              <Image src="/assets/event/logo-mark.png" alt="" width={32} height={32} className="size-8 rounded-lg" unoptimized />
              <span className="grid leading-tight">
                <span className="brand truncate font-semibold">{SITE.name}</span>
                <span className="truncate text-xs opacity-60">Studio admin</span>
              </span>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarHeader>

      <SidebarContent className="gap-0">
        {navFor(role).map((group) => {
          const { label } = group;
          const open =
            !label ||
            iconsOnly ||
            (chosen[label] ?? (OPEN_AT_FIRST.includes(label) || group.items.some((i) => i.href === current)));
          return (
          <SidebarGroup key={label ?? "top"} className="py-1.5">
            {label ? (
              <SidebarGroupLabel
                className="h-7 w-full cursor-pointer hover:text-sidebar-foreground group-data-[collapsible=icon]:pointer-events-none"
                render={<button type="button" aria-expanded={open} tabIndex={iconsOnly ? -1 : undefined} onClick={() => writeMenu({ ...chosen, [label]: !open })} />}
              >
                {label}
                <ChevronDown className={`ml-auto transition-transform ${open ? "" : "-rotate-90"}`} />
              </SidebarGroupLabel>
            ) : null}
            <SidebarGroupContent hidden={!open}>
              <SidebarMenu>
                {group.items.map((item) => (
                  <SidebarMenuItem key={item.href}>
                    <SidebarMenuButton
                      tooltip={item.label}
                      isActive={current === item.href}
                      render={<Link href={item.href} onClick={close} aria-current={current === item.href ? "page" : undefined} />}
                    >
                      <item.icon />
                      <span>{item.label}</span>
                    </SidebarMenuButton>
                    {item.href === "/admin/enquiries" && newCount > 0 ? (
                      <SidebarMenuBadge className="bg-sidebar-primary text-sidebar-primary-foreground!">
                        {newCount}
                      </SidebarMenuBadge>
                    ) : null}
                  </SidebarMenuItem>
                ))}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
          );
        })}

        <SidebarGroup className="mt-auto">
          <SidebarGroupContent>
            <SidebarMenu>
              <SidebarMenuItem>
                {/* A plain anchor: the public site is a separate root layout. */}
                <SidebarMenuButton tooltip="View website" render={<a href="/view-site" target="_blank" rel="noopener" />}>
                  <ExternalLink />
                  <span>View website</span>
                </SidebarMenuButton>
              </SidebarMenuItem>
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>

      <SidebarFooter>
        <SidebarMenu>
          <SidebarMenuItem>
            <DropdownMenu>
              <DropdownMenuTrigger render={<SidebarMenuButton size="lg" aria-label="Account" />}>
                <Avatar className="size-8">
                  <AvatarFallback className="bg-sidebar-primary text-sidebar-primary-foreground">
                    {email.slice(0, 1).toUpperCase()}
                  </AvatarFallback>
                </Avatar>
                <span className="grid min-w-0 leading-tight">
                  <span className="truncate text-sm font-medium">{roleLabel(role)}</span>
                  <span className="truncate text-xs opacity-60">{email}</span>
                </span>
                <ChevronsUpDown className="ml-auto" />
              </DropdownMenuTrigger>
              <DropdownMenuContent side="top" align="start" className="min-w-56">
                <DropdownMenuItem render={<Link href="/admin/account" onClick={close} />}>
                  <KeyRound />
                  Change password
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => void signOutAndLeave()}>
                  <LogOut />
                  Sign out
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarFooter>
      <SidebarRail />
    </Sidebar>
  );
}
