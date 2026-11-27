import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Mail, Phone } from "lucide-react";
import { Initials, StatusBadge } from "@/components/admin/lead-bits";
import { ConvertLead } from "@/components/admin/convert-lead";
import { LeadEditor } from "@/components/admin/lead-editor";
import { PageHeader } from "@/components/admin/page-header";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { Skeleton } from "@/components/ui/skeleton";
import { requireArea } from "@/lib/admin/auth";
import { formatWhen, INTENT_LABELS, type Lead } from "@/lib/admin/leads";
import { z } from "zod";

type Params = Promise<{ id: string }>;

async function Detail({ params }: { params: Params }) {
  const { supabase } = await requireArea("leads");
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();

  const { data } = await supabase.from("leads").select("*").eq("id", id).maybeSingle();
  if (!data) notFound();
  const lead = data as Lead;

  const facts = [
    ["Type", INTENT_LABELS[lead.intent]],
    ["Topic", lead.enquiry],
    ["Service", lead.service],
    ["Estimated budget", lead.budget],
    ["Preferred date", lead.preferred_date],
    ["Email", lead.email],
    ["Phone", lead.phone],
    ["Prefers", lead.preferred],
    ["Received (GMT)", formatWhen(lead.created_at)],
    ["Source", [lead.utm_source, lead.utm_medium, lead.utm_campaign].filter(Boolean).join(" / ")],
    ["Came from", lead.referrer],
  ].filter(([, value]) => value) as [string, string][];

  return (
    <>
      <PageHeader
        crumbs={[
          { label: "Website", href: "/admin/website" },
          { label: "Enquiries", href: "/admin/enquiries" },
          { label: lead.name },
        ]}
        title={lead.name}
        description={`${INTENT_LABELS[lead.intent]} · ${formatWhen(lead.created_at)}`}
        actions={
          <>
            {lead.email ? (
              <a className={buttonVariants()} href={`mailto:${lead.email}`}>
                <Mail />
                Email
              </a>
            ) : null}
            {lead.phone ? (
              <a className={buttonVariants({ variant: "outline" })} href={`tel:${lead.phone.replace(/[^+\d]/g, "")}`}>
                <Phone />
                Call
              </a>
            ) : null}
          </>
        }
      />
      <div className="grid items-start gap-4 p-4 md:p-6 lg:grid-cols-3">
        <div className="grid gap-4 lg:col-span-2">
          <Card>
            <CardHeader className="flex flex-row items-center gap-3">
              <Initials name={lead.name} className="size-11" />
              <div className="min-w-0 flex-1">
                <CardTitle>Details</CardTitle>
                <CardDescription>As submitted on the website</CardDescription>
              </div>
              <StatusBadge status={lead.status} />
            </CardHeader>
            <Separator />
            <CardContent>
              <dl className="grid gap-5 sm:grid-cols-2">
                {facts.map(([label, value]) => (
                  <div key={label} className="min-w-0">
                    <dt className="text-xs text-muted-foreground">{label}</dt>
                    <dd className="mt-1 font-medium break-words">{value}</dd>
                  </div>
                ))}
              </dl>
            </CardContent>
          </Card>
          {lead.message ? (
            <Card>
              <CardHeader>
                <CardTitle>Message</CardTitle>
              </CardHeader>
              <CardContent className="break-words whitespace-pre-wrap">{lead.message}</CardContent>
            </Card>
          ) : null}
        </div>
        <div className="grid gap-4">
          <ConvertLead id={lead.id} clientId={lead.client_id ?? null} />
          <LeadEditor key={lead.id} id={lead.id} name={lead.name} initial={{ status: lead.status, notes: lead.notes }} />
        </div>
      </div>
    </>
  );
}

export default function LeadPage({ params }: { params: Params }) {
  return (
    <Suspense fallback={<Skeleton className="m-6 h-96" />}>
      <Detail params={params} />
    </Suspense>
  );
}
