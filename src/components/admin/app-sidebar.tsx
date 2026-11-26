"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import {
  Building2,
  Calendar,
  History,
  CalendarCog,
  CalendarDays,
  ImageIcon,
  Clapperboard,
  Users,
  Wallet,
  ChevronsUpDown,
  ExternalLink,
  Inbox,
  LayoutDashboard,
  LogOut,
  KeyRound,
  FileText,
  HandCoins,
  Camera,
  FileSignature,
  Phone,
  Sun,
  UserCog,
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

const STUDIO = [
  { label: "Today", href: "/admin", icon: Sun, adminOnly: false },
  { label: "Calendar", href: "/admin/calendar", icon: Calendar, adminOnly: false },
  { label: "Projects", href: "/admin/projects", icon: Clapperboard, adminOnly: false },
  { label: "Clients", href: "/admin/clients", icon: Building2, adminOnly: false },
  { label: "Crew schedule", href: "/admin/schedule", icon: Users, adminOnly: false },
  { label: "Equipment", href: "/admin/equipment", icon: Camera, adminOnly: false },
  { label: "Contracts & releases", href: "/admin/legal", icon: FileSignature, adminOnly: false },
  { label: "Finance", href: "/admin/finance", icon: Wallet, adminOnly: true },
  { label: "Quotes & invoices", href: "/admin/billing", icon: FileText, adminOnly: true },
  { label: "Crew payouts", href: "/admin/payouts", icon: HandCoins, adminOnly: true },
];

export function AppSidebar({ email, newCount, isAdmin }: { email: string; newCount: number; isAdmin: boolean }) {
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
          <SidebarGroupLabel>Studio</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {STUDIO.filter((item) => isAdmin || !item.adminOnly).map((item) => (
                <SidebarMenuItem key={item.href}>
                  <SidebarMenuButton
                    tooltip={item.label}
                    isActive={item.href === "/admin" ? pathname === "/admin" : pathname.startsWith(item.href)}
                    render={<Link href={item.href} onClick={close} />}
                  >
                    <item.icon />
                    <span>{item.label}</span>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              ))}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>

        {isAdmin ? (
        <>
        <SidebarGroup>
          <SidebarGroupLabel>Website</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              <SidebarMenuItem>
                <SidebarMenuButton
                  tooltip="Overview"
                  isActive={pathname === "/admin/website"}
                  render={<Link href="/admin/website" onClick={close} />}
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
              <SidebarMenuItem>
                <SidebarMenuButton
                  tooltip="Pages & images"
                  isActive={pathname.startsWith("/admin/content")}
                  render={<Link href="/admin/content" onClick={close} />}
                >
                  <ImageIcon />
                  <span>Pages & images</span>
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

        <SidebarGroup>
          <SidebarGroupLabel>Team</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              <SidebarMenuItem>
                <SidebarMenuButton
                  tooltip="Staff"
                  isActive={pathname === "/admin/team"}
                  render={<Link href="/admin/team" onClick={close} />}
                >
                  <UserCog />
                  <span>Staff</span>
                </SidebarMenuButton>
              </SidebarMenuItem>
              <SidebarMenuItem>
                <SidebarMenuButton
                  tooltip="Activity log"
                  isActive={pathname === "/admin/activity"}
                  render={<Link href="/admin/activity" onClick={close} />}
                >
                  <History />
                  <span>Activity log</span>
                </SidebarMenuButton>
              </SidebarMenuItem>
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
        </>
        ) : null}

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
                  <span className="truncate text-sm font-medium">{isAdmin ? "Admin" : "Staff"}</span>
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
