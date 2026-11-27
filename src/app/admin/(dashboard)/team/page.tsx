import { Suspense } from "react";
import { PageHeader } from "@/components/admin/page-header";
import { TeamTable } from "@/components/admin/tables/team-table";
import { AddMember } from "@/components/admin/team-controls";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { requireAdmin } from "@/lib/admin/auth";
import { isAdminRole, ROLE_DEFS, ROLES } from "@/lib/admin/permissions";
import { isTopLevel, listMembers } from "@/lib/admin/team";

async function Team() {
  const { user, role } = await requireAdmin();
  const [{ members, failed }, top] = await Promise.all([listMembers(), isTopLevel(role)]);

  return (
    <>
      <PageHeader
        crumbs={[{ label: "Staff" }]}
        title="Staff"
        description="Who can sign in, and what they can do."
        actions={<AddMember top={top} />}
      />
      <div className="grid gap-4 p-4 md:p-6">
        <Card>
          <CardContent>
            {failed ? (
              <p className="py-6">Couldn’t load the team. Check that 003-studio.sql has been run.</p>
            ) : (
              <TeamTable
                rows={members.map((m) => ({
                  ...m,
                  lastSignIn: m.lastSignIn ?? "",
                  you: m.id === user.id,
                  manage: m.id !== user.id && (top || !isAdminRole(m.role)),
                  top,
                }))}
              />
            )}
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>What each role can change</CardTitle>
            <CardDescription>
              Everyone can look at projects, clients, schedules and equipment. Money is seen only by admins and finance,
              enquiries only by admins and sales. Deleting records is for admins.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <dl className="grid gap-x-6 gap-y-3 text-sm sm:grid-cols-2 xl:grid-cols-3">
              {ROLES.map((r) => (
                <div key={r}>
                  <dt className="font-medium">{ROLE_DEFS[r].label}</dt>
                  <dd className="text-muted-foreground">{ROLE_DEFS[r].summary}</dd>
                </div>
              ))}
            </dl>
          </CardContent>
        </Card>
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
