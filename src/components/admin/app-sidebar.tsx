"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import {
  CalendarCog,
  CalendarDays,
  ChevronsUpDown,
  ExternalLink,
  Inbox,
  LayoutDashboard,
  LogOut,
  Phone,
  Warehouse,
} from "lucide-react";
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
import { SITE } from "@/lib/content";

const VIEWS = [
  { label: "Event sign-ups", href: "/admin/enquiries?intent=updates", key: "updates", icon: CalendarDays },
  { label: "Call backs", href: "/admin/enquiries?intent=callback", key: "callback", icon: Phone },
  { label: "Project & hire", href: "/admin/enquiries?intent=contact", key: "contact", icon: Warehouse },
];

export async function signOutAndLeave() {
  await signOut();
  // A full load, so no enquiry data or old redirects survive in the browser.
  window.location.replace("/admin/login");
}

export function AppSidebar({ email, newCount }: { email: string; newCount: number }) {
  const pathname = usePathname();
  const intent = useSearchParams().get("intent");
  const { setOpenMobile } = useSidebar();
  const close = () => setOpenMobile(false);
  const inList = pathname.startsWith("/admin/enquiries");

  return (
    <Sidebar collapsible="icon">
      <SidebarHeader>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton size="lg" render={<Link href="/admin" onClick={close} />}>
              <Image
                src="/assets/event/logo-mark.png"
                alt=""
                width={32}
                height={32}
                className="size-8 rounded-lg"
                unoptimized
              />
              <span className="grid leading-tight">
                <span className="brand truncate font-semibold">{SITE.name}</span>
                <span className="truncate text-xs opacity-60">Studio admin</span>
              </span>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarHeader>

      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupLabel>Workspace</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              <SidebarMenuItem>
                <SidebarMenuButton
                  tooltip="Overview"
                  isActive={pathname === "/admin"}
                  render={<Link href="/admin" onClick={close} />}
                >
                  <LayoutDashboard />
                  <span>Overview</span>
                </SidebarMenuButton>
              </SidebarMenuItem>
              <SidebarMenuItem>
                <SidebarMenuButton
                  tooltip="Enquiries"
                  isActive={inList && !intent}
                  render={<Link href="/admin/enquiries" onClick={close} />}
                >
                  <Inbox />
                  <span>All enquiries</span>
                </SidebarMenuButton>
                {newCount > 0 ? (
                  <SidebarMenuBadge className="bg-sidebar-primary text-sidebar-primary-foreground!">
                    {newCount}
                  </SidebarMenuBadge>
                ) : null}
              </SidebarMenuItem>
              <SidebarMenuItem>
                <SidebarMenuButton
                  tooltip="Events"
                  isActive={pathname.startsWith("/admin/events")}
                  render={<Link href="/admin/events" onClick={close} />}
                >
                  <CalendarCog />
                  <span>Events</span>
                </SidebarMenuButton>
              </SidebarMenuItem>
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>

        <SidebarGroup>
          <SidebarGroupLabel>Views</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {VIEWS.map((v) => (
                <SidebarMenuItem key={v.key}>
                  <SidebarMenuButton
                    tooltip={v.label}
                    isActive={inList && intent === v.key}
                    render={<Link href={v.href} onClick={close} />}
                  >
                    <v.icon />
                    <span>{v.label}</span>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              ))}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>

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
                  <span className="truncate text-sm font-medium">Admin</span>
                  <span className="truncate text-xs opacity-60">{email}</span>
                </span>
                <ChevronsUpDown className="ml-auto" />
              </DropdownMenuTrigger>
              <DropdownMenuContent side="top" align="start" className="min-w-56">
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
