import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { z } from "zod";
import { LeadEditor } from "@/components/admin/lead-editor";
import { AdminShell } from "@/components/admin/shell";
import { requireAdmin } from "@/lib/admin/auth";
import { formatWhen, INTENT_LABELS, type Lead } from "@/lib/admin/leads";

type Params = Promise<{ id: string }>;

async function Detail({ params }: { params: Params }) {
  const { supabase, user } = await requireAdmin();
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();

  const { data } = await supabase.from("leads").select("*").eq("id", id).maybeSingle();
  if (!data) notFound();
  const lead = data as Lead;

  const facts: [string, React.ReactNode][] = [
    ["Received (GMT)", formatWhen(lead.created_at)],
    ["Type", INTENT_LABELS[lead.intent]],
    ["Email", lead.email && <a className="a-link" href={`mailto:${lead.email}`}>{lead.email}</a>],
    ["Phone", lead.phone && <a className="a-link" href={`tel:${lead.phone.replace(/[^+\d]/g, "")}`}>{lead.phone}</a>],
    ["Prefers", lead.preferred],
    ["Topic", lead.enquiry],
    ["Message", lead.message],
    ["Source", [lead.utm_source, lead.utm_medium, lead.utm_campaign].filter(Boolean).join(" / ")],
    ["Came from", lead.referrer],
  ];

  return (
    <AdminShell email={user.email}>
      <Link className="a-link" href="/admin">
        ← All enquiries
      </Link>
      <h1>{lead.name}</h1>
      <div className="a-split">
        <dl className="a-card">
          {facts
            .filter(([, value]) => value)
            .map(([label, value]) => (
              <div key={label}>
                <dt>{label}</dt>
                <dd>{value}</dd>
              </div>
            ))}
        </dl>
        <LeadEditor key={lead.id} id={lead.id} name={lead.name} initial={{ status: lead.status, notes: lead.notes }} />
      </div>
    </AdminShell>
  );
}

export default function LeadPage({ params }: { params: Params }) {
  return (
    <Suspense fallback={<p className="a-main">Loading…</p>}>
      <Detail params={params} />
    </Suspense>
  );
}
