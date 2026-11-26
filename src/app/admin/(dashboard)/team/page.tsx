import { Suspense } from "react";
import { PageHeader } from "@/components/admin/page-header";
import { TeamTable } from "@/components/admin/tables/team-table";
import { AddMember } from "@/components/admin/team-controls";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { requireAdmin } from "@/lib/admin/auth";
import { listMembers } from "@/lib/admin/team";

async function Team() {
  const { user } = await requireAdmin();
  const { members, failed } = await listMembers();

  return (
    <>
      <PageHeader
        crumbs={[{ label: "Staff" }]}
        title="Staff"
        description="Who can sign in, and what they can do."
        actions={<AddMember />}
      />
      <div className="grid gap-4 p-4 md:p-6">
        <Card>
          <CardContent>
            {failed ? (
              <p className="py-6">Couldn’t load the team. Check that 003-studio.sql has been run.</p>
            ) : (
              <TeamTable
                rows={members.map((m) => ({ ...m, lastSignIn: m.lastSignIn ?? "", you: m.id === user.id }))}
              />
            )}
          </CardContent>
        </Card>
        <p className="text-sm text-muted-foreground">
          Admins can do everything. Staff can work on the calendar, projects and schedules, but can’t see money,
          enquiries or website content, or delete records.
        </p>
      </div>
    </>
  );
}

export default function TeamPage() {
  return (
    <Suspense fallback={<Skeleton className="m-6 h-96" />}>
      <Team />
    </Suspense>
  );
}
