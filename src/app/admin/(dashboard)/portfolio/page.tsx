import { Suspense } from "react";
import Link from "next/link";
import { Plus } from "lucide-react";
import { LinkTabs } from "@/components/admin/link-tabs";
import { PageHeader } from "@/components/admin/page-header";
import { PortfolioTable } from "@/components/admin/tables/showcase-tables";
import { RecordDialog } from "@/components/studio/record-dialog";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { requireMember } from "@/lib/admin/auth";
import type { PortfolioItem } from "@/lib/showcase";
import { readAll } from "@/lib/studio/data";
import type { Project } from "@/lib/studio/types";
import { NewDraft } from "./new-draft";

type Search = Promise<Record<string, string | string[] | undefined>>;

const VIEWS = [
  { value: "", label: "All" },
  { value: "draft", label: "Drafts" },
  { value: "in_review", label: "Waiting for approval" },
  { value: "published", label: "Published" },
];

async function Portfolio({ searchParams }: { searchParams: Search }) {
  const { supabase, can } = await requireMember();
  const publisher = can("website");
  const asked = (await searchParams).status;
  const status = VIEWS.find((v) => v.value === asked)?.value ?? "";
  const [records, projects] = await Promise.all([
    readAll<PortfolioItem>(supabase, "portfolio_items", "created_at"),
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
  const newest = [...records.rows].reverse();
  const count = (value: string) => (value ? newest.filter((p) => p.status === value).length : newest.length);

  return (
    <>
      <PageHeader
        crumbs={[{ label: "Portfolio" }]}
        title="Portfolio"
        description={
          publisher
            ? "Nothing appears on the website until you publish it."
            : "Add finished work and send it for approval. An admin or content manager publishes it."
        }
        actions={
          <>
            <Link href="/#work" target="_blank" className={buttonVariants({ variant: "outline" })}>
              View on site
            </Link>
            {publisher ? (
              <RecordDialog name="portfolio" options={{ project_id: choices }} trigger={<Button />}>
                <Plus />
                New piece
              </RecordDialog>
            ) : (
              <NewDraft projects={choices} />
            )}
          </>
        }
      />
      <div className="grid min-w-0 gap-4 p-4 md:p-6">
        <LinkTabs
          label="Portfolio status"
          value={status}
          items={VIEWS.map((v) => ({
            value: v.value,
            label: `${v.label} (${count(v.value)})`,
            href: v.value ? `/admin/portfolio?status=${v.value}` : "/admin/portfolio",
          }))}
        />
        <Card className="min-w-0">
          <CardContent>
            <PortfolioTable
              rows={status ? newest.filter((p) => p.status === status) : newest}
              projects={choices}
              publisher={publisher}
            />
          </CardContent>
        </Card>
      </div>
    </>
  );
}

export default function PortfolioPage({ searchParams }: { searchParams: Search }) {
  return (
    <Suspense fallback={<Skeleton className="m-6 h-96" />}>
      <Portfolio searchParams={searchParams} />
    </Suspense>
  );
}
