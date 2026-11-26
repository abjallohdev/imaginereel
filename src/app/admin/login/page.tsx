import { Suspense } from "react";
import { LoginForm } from "@/components/admin/login-form";
import { AdminShell } from "@/components/admin/shell";
import { SignOutButton } from "@/components/admin/sign-out-button";

type Search = Promise<{ denied?: string }>;

async function Denied({ searchParams }: { searchParams: Search }) {
  if (!(await searchParams).denied) return null;
  return (
    <div className="a-card">
      <p className="a-error">That account doesn’t have access to the dashboard.</p>
      <SignOutButton label="Sign out of it" />
    </div>
  );
}

export default function LoginPage({ searchParams }: { searchParams: Search }) {
  return (
    <AdminShell>
      <div className="a-narrow">
        <h1>Sign in</h1>
        <Suspense>
          <Denied searchParams={searchParams} />
        </Suspense>
        <LoginForm />
      </div>
    </AdminShell>
  );
}
