import { Suspense } from "react";
import { PageHeader } from "@/components/admin/page-header";
import { PasswordForm } from "@/components/admin/password-form";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { requireMember } from "@/lib/admin/auth";

async function Account() {
  const { user } = await requireMember();
  return (
    <>
      <PageHeader crumbs={[{ label: "Your account" }]} title="Change password" description={user.email} />
      <div className="p-4 md:p-6">
        <Card className="max-w-md">
          <CardContent>
            <PasswordForm />
          </CardContent>
        </Card>
      </div>
    </>
  );
}

export default function AccountPage() {
  return (
    <Suspense fallback={<Skeleton className="m-6 h-72" />}>
      <Account />
    </Suspense>
  );
}
