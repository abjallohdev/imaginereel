import {
  Building2,
  Calendar,
  CalendarCog,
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

export type NavItem = { label: string; href: string; icon: LucideIcon };
export type NavGroup = { label?: string; adminOnly?: boolean; items: NavItem[] };

/**
 * The dashboard's map, grouped by the job being done. The sidebar and the breadcrumbs are both
 * drawn from it, so they can't disagree. Hiding a group is only tidiness: every page checks the
 * role itself, and the database checks it again.
 */
export const NAV: NavGroup[] = [
  { items: [{ label: "Today", href: "/admin", icon: Sun }] },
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
      { label: "Equipment", href: "/admin/equipment", icon: Camera },
    ],
  },
  {
    label: "Money",
    adminOnly: true,
    items: [
      { label: "Quotes & invoices", href: "/admin/billing", icon: FileText },
      { label: "Crew payouts", href: "/admin/payouts", icon: HandCoins },
      { label: "Finance", href: "/admin/finance", icon: Wallet },
    ],
  },
  {
    label: "Website",
    adminOnly: true,
    items: [
      { label: "Overview", href: "/admin/website", icon: LayoutDashboard },
      { label: "Enquiries", href: "/admin/enquiries", icon: Inbox },
      { label: "Services & pricing", href: "/admin/services", icon: Tags },
      { label: "Testimonials", href: "/admin/testimonials", icon: MessageSquareQuote },
      { label: "Events", href: "/admin/events", icon: CalendarCog },
      { label: "Pages & images", href: "/admin/content", icon: ImageIcon },
    ],
  },
  {
    label: "Settings",
    adminOnly: true,
    items: [
      { label: "Staff", href: "/admin/team", icon: UserCog },
      { label: "Activity log", href: "/admin/activity", icon: History },
    ],
  },
];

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
