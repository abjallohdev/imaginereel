import Link from "next/link";
import { Suspense } from "react";
import { ExternalLink } from "lucide-react";
import { PageHeader } from "@/components/admin/page-header";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { requireArea } from "@/lib/admin/auth";
import { resolveSection, SECTION_KEYS, section } from "@/lib/site-content";

async function Sections() {
  const { supabase } = await requireArea("website");
  const { data, error } = await supabase.from("site_content").select("key,data");
  const saved = new Map((data ?? []).map((row) => [row.key as string, row.data]));

  return (
    <>
      <PageHeader
        crumbs={[{ label: "Website", href: "/admin/website" }, { label: "Pages & images" }]}
        title="Pages & images"
        description="The words and pictures on your website, section by section."
        actions={
          <a href="/view-site" target="_blank" rel="noopener" className={buttonVariants({ variant: "outline" })}>
            <ExternalLink />
            View website
          </a>
        }
      />
      {error ? (
        <p className="m-4 rounded-lg border bg-card p-6 md:m-6">
          Editing isn’t set up yet. Run <code>supabase/004-content.sql</code> in the Supabase SQL editor, then reload.
          Until then the website shows its built-in content.
        </p>
      ) : (
        <div className="grid gap-4 p-4 sm:grid-cols-2 md:p-6 xl:grid-cols-3">
          {SECTION_KEYS.map((key) => {
            const def = section(key);
            const values = resolveSection(key, saved.get(key));
            return (
              <Link key={key} href={`/admin/content/${key}`} className="group">
                <Card className="h-full gap-3 pt-0 group-hover:ring-2 group-hover:ring-(--gold)">
                  {values.image ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={values.image} alt="" className="aspect-video w-full object-cover" />
                  ) : (
                    // A section with words only: show the words.
                    <span className="flex aspect-video w-full items-center justify-center bg-muted px-4 text-center text-lg font-semibold">
                      {values.line1 ? `${values.line1} ${values.line2}` : def.label}
                    </span>
                  )}
                  <CardHeader>
                    <CardTitle>{def.label}</CardTitle>
                    <CardDescription>{def.hint}</CardDescription>
                  </CardHeader>
                  <CardContent>
                    <Badge variant="secondary">{saved.has(key) ? "Edited" : "Original"}</Badge>
                  </CardContent>
                </Card>
              </Link>
            );
          })}
        </div>
      )}
    </>
  );
}

export default function ContentPage() {
  return (
    <Suspense fallback={<Skeleton className="m-6 h-96" />}>
      <Sections />
    </Suspense>
  );
}
