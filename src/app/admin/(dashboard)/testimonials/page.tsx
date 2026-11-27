import { Suspense } from "react";
import Link from "next/link";
import { Plus } from "lucide-react";
import { PageHeader } from "@/components/admin/page-header";
import { TestimonialsTable } from "@/components/admin/tables/showcase-tables";
import { RecordDialog } from "@/components/studio/record-dialog";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { requireArea } from "@/lib/admin/auth";
import type { Testimonial } from "@/lib/showcase";
import { readAll } from "@/lib/studio/data";
import type { Project } from "@/lib/studio/types";

async function Testimonials() {
  const { supabase } = await requireArea("website");
  const [records, projects] = await Promise.all([
    readAll<Testimonial>(supabase, "testimonials", "created_at"),
    readAll<Project>(supabase, "projects", "name"),
  ]);
  if (records.failed) {
    return (
      <p className="m-4 rounded-lg border bg-card p-6 md:m-6">
        This isn’t set up yet. Run <code>supabase/009-public-content.sql</code> in the Supabase SQL editor, then reload.
      </p>
    );
  }
  const choices = projects.rows.map((p) => ({ value: p.id, label: p.name }));

  return (
    <>
      <PageHeader
        crumbs={[{ label: "Testimonials" }]}
        title="Testimonials"
        description="Client words for the website, published only with their agreement."
        actions={
          <>
            <Link href="/#work" target="_blank" className={buttonVariants({ variant: "outline" })}>
              View on site
            </Link>
            <RecordDialog name="testimonial" options={{ project_id: choices }} trigger={<Button />}>
              <Plus />
              New testimonial
            </RecordDialog>
          </>
        }
      />
      <div className="min-w-0 p-4 md:p-6">
        <Card className="min-w-0">
          <CardContent>
            <TestimonialsTable rows={[...records.rows].reverse()} projects={choices} />
          </CardContent>
        </Card>
      </div>
    </>
  );
}

export default function TestimonialsPage() {
  return (
    <Suspense fallback={<Skeleton className="m-6 h-96" />}>
      <Testimonials />
    </Suspense>
  );
}
