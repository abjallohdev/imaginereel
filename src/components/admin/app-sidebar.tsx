"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ChevronsUpDown, ExternalLink, KeyRound, LogOut } from "lucide-react";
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

export function AppSidebar({ email, newCount, role }: { email: string; newCount: number; role: Role }) {
  const current = findNav(usePathname())?.item.href;
  const { setOpenMobile } = useSidebar();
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
        {navFor(role).map((group) => (
          <SidebarGroup key={group.label ?? "top"} className="py-1.5">
            {group.label ? <SidebarGroupLabel className="h-7">{group.label}</SidebarGroupLabel> : null}
            <SidebarGroupContent>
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
        ))}

        <SidebarGroup className="mt-auto">
          <SidebarGroupContent>
            <SidebarMenu>
              <SidebarMenuItem>
                {/* A plain anchor: the public site is a separate root layout. */}
                <SidebarMenuButton tooltip="View website" render={<a href="/" target="_blank" rel="noopener" />}>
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
