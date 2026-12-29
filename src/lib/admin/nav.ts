import {
  Building2,
  Calendar,
  CalendarCog,
  ClipboardCheck,
  Camera,
  Clapperboard,
  FileSignature,
  FileText,
  HandCoins,
  History,
  ImageIcon,
  Images,
  Inbox,
  ListChecks,
  MessageSquareQuote,
  LayoutDashboard,
  Sun,
  Tags,
  UserCog,
  Users,
  Wallet,
  type LucideIcon,
} from "lucide-react";
import { allows, type Need, type Role } from "./permissions";

/** `needs` limits who sees the entry; without it, everyone on the team does. */
export type NavItem = { label: string; href: string; icon: LucideIcon; needs?: Need };
export type NavGroup = { label?: string; items: NavItem[] };

/**
 * The dashboard's map, grouped by the job being done. The sidebar and the breadcrumbs are both
 * drawn from it, so they can't disagree. Hiding a group is only tidiness: every page checks the
 * role itself, and the database checks it again.
 */
export const NAV: NavGroup[] = [
  {
    items: [
      { label: "Today", href: "/admin", icon: Sun },
      // Where new business arrives, so it sits at the top rather than under Website.
      { label: "Enquiries", href: "/admin/enquiries", icon: Inbox, needs: "leads" },
    ],
  },
  {
    label: "Work",
    items: [
      { label: "Projects", href: "/admin/projects", icon: Clapperboard },
      { label: "Tasks", href: "/admin/tasks", icon: ListChecks },
      { label: "Clients", href: "/admin/clients", icon: Building2 },
      { label: "Contracts & releases", href: "/admin/legal", icon: FileSignature },
      { label: "Portfolio", href: "/admin/portfolio", icon: Images },
    ],
  },
  {
    label: "Schedule",
    items: [
      { label: "Studio calendar", href: "/admin/calendar", icon: Calendar },
      { label: "Crew", href: "/admin/schedule", icon: Users },
      { label: "Attendance", href: "/admin/attendance", icon: ClipboardCheck, needs: "attendance" },
      { label: "Equipment", href: "/admin/equipment", icon: Camera },
    ],
  },
  {
    label: "Money",
    items: [
      { label: "Quotes & invoices", href: "/admin/billing", icon: FileText, needs: "money" },
      { label: "Crew payouts", href: "/admin/payouts", icon: HandCoins, needs: "money" },
      { label: "Finance", href: "/admin/finance", icon: Wallet, needs: "money" },
    ],
  },
  {
    label: "Website",
    items: [
      { label: "Overview", href: "/admin/website", icon: LayoutDashboard, needs: "leads" },
      { label: "Services & pricing", href: "/admin/services", icon: Tags, needs: "website" },
      { label: "Testimonials", href: "/admin/testimonials", icon: MessageSquareQuote, needs: "website" },
      { label: "Events", href: "/admin/events", icon: CalendarCog, needs: "website" },
      { label: "Pages & images", href: "/admin/content", icon: ImageIcon, needs: "website" },
    ],
  },
  {
    label: "Settings",
    items: [
      { label: "Staff", href: "/admin/team", icon: UserCog, needs: "admin" },
      { label: "Activity log", href: "/admin/activity", icon: History, needs: "admin" },
    ],
  },
];

/** The map as one person sees it: entries they can't use, and groups left empty, are gone. */
export function navFor(role: Role) {
  return NAV.map((group) => ({ ...group, items: group.items.filter((i) => !i.needs || allows(role, i.needs)) })).filter(
    (group) => group.items.length,
  );
}

/** The entry a path belongs to: "/admin/projects/123" is under Projects. */
export function findNav(pathname: string) {
  for (const group of NAV) {
    for (const item of group.items) {
      if (item.href === "/admin" ? pathname === "/admin" : pathname === item.href || pathname.startsWith(`${item.href}/`)) {
        return { group, item };
      }
    }
  }
  return null;
}
