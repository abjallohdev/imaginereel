import { notFound } from "next/navigation";
import { Suspense } from "react";
import { PageHeader } from "@/components/admin/page-header";
import { SectionForm } from "@/components/admin/section-form";
import { Skeleton } from "@/components/ui/skeleton";
import { requireArea } from "@/lib/admin/auth";
import { isSectionKey, resolveSection, section } from "@/lib/site-content";

type Params = Promise<{ key: string }>;

async function Editor({ params }: { params: Params }) {
  const { supabase } = await requireArea("website");
  const { key } = await params;
  if (!isSectionKey(key)) notFound();

  const { data, error } = await supabase.from("site_content").select("data").eq("key", key).maybeSingle();
  const def = section(key);

  return (
    <>
      <PageHeader
        crumbs={[{ label: "Pages & images", href: "/admin/content" }, { label: def.label }]}
        title={def.label}
        description={def.hint}
      />
      {error ? (
        <p className="m-4 rounded-lg border bg-card p-6 md:m-6">
          Run <code>supabase/004-content.sql</code> first.
        </p>
      ) : (
        <SectionForm key={key} sectionKey={key} initial={resolveSection(key, data?.data)} edited={Boolean(data)} />
      )}
    </>
  );
}

export default function SectionPage({ params }: { params: Params }) {
  return (
    <Suspense fallback={<Skeleton className="m-6 h-96" />}>
      <Editor params={params} />
    </Suspense>
  );
}
