import Link from "next/link";
import { Suspense } from "react";
import { BillingSetup } from "@/components/billing/setup-notice";
import { DocumentEditor } from "@/components/billing/document-editor";
import { PageHeader } from "@/components/admin/page-header";
import { Skeleton } from "@/components/ui/skeleton";
import { requireArea } from "@/lib/admin/auth";
import { editorData } from "@/lib/billing/load";
import { docTitle } from "@/lib/billing/types";
import { isoDay } from "@/lib/studio/dates";

type Search = Promise<{ kind?: string; client?: string; project?: string }>;

async function NewDocument({ searchParams }: { searchParams: Search }) {
  const { supabase } = await requireArea("money");
  const params = await searchParams;
  const kind = params.kind === "quote" ? "quote" : "invoice";
  const data = await editorData(supabase);
  if (data.failed) return <BillingSetup />;

  const project = data.projects.find((p) => p.value === params.project);
  const client = project?.clientId ?? data.clients.find((c) => c.value === params.client)?.value ?? "";
  const today = new Date();
  const due = new Date(today.getTime() + Number(data.settings.due_days) * 86_400_000);

  return (
    <>
      <PageHeader
        crumbs={[{ label: "Billing", href: "/admin/billing" }, { label: `New ${kind}` }]}
        title={`New ${docTitle(kind).toLowerCase()}`}
        description={
          data.clients.length ? (
            "A draft until you issue it."
          ) : (
            <>
              Add a client first, under <Link href="/admin/clients" className="underline">Clients</Link>.
            </>
          )
        }
      />
      <DocumentEditor
        id={null}
        kind={kind}
        clients={data.clients}
        projects={data.projects}
        alreadyAgreed={data.alreadyAgreed}
        initial={{
          client_id: client,
          project_id: project?.value ?? "",
          issue_date: isoDay(today),
          due_date: isoDay(due),
          currency: "SLE",
          tax_name: data.settings.tax_name,
          tax_rate: String(Number(data.settings.tax_rate)),
          notes: "",
          items: [{ description: "", quantity: "1", price: "" }],
        }}
      />
    </>
  );
}

export default function NewDocumentPage({ searchParams }: { searchParams: Search }) {
  return (
    <Suspense fallback={<Skeleton className="m-6 h-96" />}>
      <NewDocument searchParams={searchParams} />
    </Suspense>
  );
}
