import Link from "next/link";
import { Suspense } from "react";
import { CalendarDays, Inbox, Sparkles, TrendingUp } from "lucide-react";
import { Initials, StatusBadge } from "@/components/admin/lead-bits";
import { PageHeader } from "@/components/admin/page-header";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { requireArea } from "@/lib/admin/auth";
import { formatWhen, INTENT_LABELS } from "@/lib/admin/leads";
import { overview } from "@/lib/admin/stats";
import { getCurrentEvent } from "@/lib/current-event";
import { eventTitle } from "@/lib/events";

async function Overview() {
  const { supabase } = await requireArea("leads");
  const [data, event] = await Promise.all([overview(supabase), getCurrentEvent()]);

  const stats = [
    { label: "Total enquiries", value: data.total, note: "All time", icon: Inbox },
    { label: "Awaiting reply", value: data.fresh, note: "Marked as new", icon: Sparkles },
    { label: "Event sign-ups", value: data.updates, note: event ? `Now promoting ${eventTitle(event)}` : "No event running", icon: CalendarDays },
    { label: "Last 7 days", value: data.week, note: "Received", icon: TrendingUp },
  ];
  const mix = [
    { label: "Event sign-ups", value: data.updates, href: "/admin/enquiries?intent=updates" },
    { label: "Call backs", value: data.callback, href: "/admin/enquiries?intent=callback" },
    { label: "Project & hire enquiries", value: data.contact, href: "/admin/enquiries?intent=contact" },
  ];

  return (
    <>
      <PageHeader
        crumbs={[{ label: "Website" }]}
        title="Website overview"
        description="What has come in through the website."
        actions={
          <Link href="/admin/enquiries" className={buttonVariants()}>
            View all enquiries
          </Link>
        }
      />
      <div className="grid gap-4 p-4 md:p-6">
        {data.failed ? (
          <p className="text-destructive">Couldn’t load figures. Check the database setup in ADMIN.md.</p>
        ) : null}

        <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
          {stats.map((s) => (
            <Card key={s.label}>
              <CardHeader className="flex flex-row items-center justify-between gap-2">
                <CardDescription>{s.label}</CardDescription>
                <span className="rounded-lg bg-(--gold)/20 p-2 text-amber-900 dark:text-amber-300">
                  <s.icon className="size-4" />
                </span>
              </CardHeader>
              <CardContent>
                <p className="text-3xl font-semibold tabular-nums">{s.value}</p>
                <p className="mt-1 text-xs text-muted-foreground">{s.note}</p>
              </CardContent>
            </Card>
          ))}
        </div>

        <div className="grid items-start gap-4 lg:grid-cols-3">
          <Card className="lg:col-span-2">
            <CardHeader>
              <CardTitle>Latest</CardTitle>
              <CardDescription>The most recent submissions</CardDescription>
            </CardHeader>
            <CardContent>
              {data.recent.length === 0 ? (
                <p className="py-8 text-center text-muted-foreground">Nothing has come in yet.</p>
              ) : (
                <ul className="divide-y">
                  {data.recent.map((l) => (
                    <li key={l.id}>
                      <Link
                        href={`/admin/enquiries/${l.id}`}
                        className="-mx-2 flex items-center gap-3 rounded-lg px-2 py-3 hover:bg-muted"
                      >
                        <Initials name={l.name} />
                        <span className="min-w-0 flex-1">
                          <span className="block truncate font-medium">{l.name}</span>
                          <span className="block truncate text-xs text-muted-foreground">
                            {INTENT_LABELS[l.intent]} · {formatWhen(l.created_at)}
                          </span>
                        </span>
                        <StatusBadge status={l.status} />
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>By type</CardTitle>
              <CardDescription>{data.hire} about space hire</CardDescription>
            </CardHeader>
            <CardContent className="grid gap-5">
              {mix.map((m) => (
                <Link key={m.label} href={m.href} className="group grid gap-2">
                  <span className="flex justify-between gap-2 text-sm">
                    <span className="group-hover:underline">{m.label}</span>
                    <span className="font-medium tabular-nums">{m.value}</span>
                  </span>
                  <span className="h-2 overflow-hidden rounded-full bg-muted">
                    <span
                      className="block h-full rounded-full bg-(--gold)"
                      style={{ width: `${data.total ? (m.value / data.total) * 100 : 0}%` }}
                    />
                  </span>
                </Link>
              ))}
            </CardContent>
          </Card>
        </div>
      </div>
    </>
  );
}

export default function WebsiteOverviewPage() {
  return (
    <Suspense fallback={<Skeleton className="m-6 h-96" />}>
      <Overview />
    </Suspense>
  );
}
