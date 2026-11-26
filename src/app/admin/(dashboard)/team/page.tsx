import { Suspense } from "react";
import { Initials } from "@/components/admin/lead-bits";
import { PageHeader } from "@/components/admin/page-header";
import { AddMember, MemberMenu } from "@/components/admin/team-controls";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { requireAdmin } from "@/lib/admin/auth";
import { formatWhen } from "@/lib/admin/leads";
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
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Person</TableHead>
                    <TableHead>Role</TableHead>
                    <TableHead className="hidden md:table-cell">Last signed in (GMT)</TableHead>
                    <TableHead>
                      <span className="sr-only">Manage</span>
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {members.map((m) => (
                    <TableRow key={m.id}>
                      <TableCell>
                        <span className="flex items-center gap-3">
                          <Initials name={m.name || m.email} className="hidden sm:flex" />
                          <span className="min-w-0">
                            <span className="block max-w-40 truncate font-medium sm:max-w-72">
                              {m.name || m.email}
                              {m.id === user.id ? " (you)" : ""}
                            </span>
                            <span className="block max-w-40 truncate text-xs text-muted-foreground sm:max-w-72">{m.email}</span>
                          </span>
                        </span>
                      </TableCell>
                      <TableCell>
                        <Badge variant={m.role === "admin" ? "default" : "secondary"} className="capitalize">
                          {m.role}
                        </Badge>
                      </TableCell>
                      <TableCell className="hidden md:table-cell">{m.lastSignIn ? formatWhen(m.lastSignIn) : "Never"}</TableCell>
                      <TableCell className="text-right">
                        {m.id === user.id ? null : <MemberMenu id={m.id} email={m.email} role={m.role} />}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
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
