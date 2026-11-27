import { Suspense } from "react";
import Link from "next/link";
import { Plus } from "lucide-react";
import { PageHeader } from "@/components/admin/page-header";
import { ServicesTable } from "@/components/admin/tables/showcase-tables";
import { RecordDialog } from "@/components/studio/record-dialog";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { requireArea } from "@/lib/admin/auth";
import type { Service } from "@/lib/showcase";
import { readAll } from "@/lib/studio/data";

async function Services() {
  const { supabase } = await requireArea("website");
  const records = await readAll<Service>(supabase, "services", "name");
  if (records.failed) {
    return (
      <p className="m-4 rounded-lg border bg-card p-6 md:m-6">
        This isn’t set up yet. Run <code>supabase/009-public-content.sql</code> in the Supabase SQL editor, then reload.
      </p>
    );
  }

  return (
    <>
      <PageHeader
        crumbs={[{ label: "Services & pricing" }]}
        title="Services & pricing"
        description="What you offer. Only services marked to show appear on the website."
        actions={
          <>
            <Link href="/#services" target="_blank" className={buttonVariants({ variant: "outline" })}>
              View on site
            </Link>
            <RecordDialog name="service" trigger={<Button />}>
              <Plus />
              New service
            </RecordDialog>
          </>
        }
      />
      <div className="min-w-0 p-4 md:p-6">
        <Card className="min-w-0">
          <CardContent>
            <ServicesTable rows={records.rows} />
          </CardContent>
        </Card>
      </div>
    </>
  );
}

export default function ServicesPage() {
  return (
    <Suspense fallback={<Skeleton className="m-6 h-96" />}>
      <Services />
    </Suspense>
  );
}
