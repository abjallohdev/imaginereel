import Image from "next/image";
import { Suspense } from "react";
import { LoginForm } from "@/components/admin/login-form";
import { ThemeToggle } from "@/components/admin/theme-toggle";
import { SignOutButton } from "@/components/admin/sign-out-button";
import { Card, CardContent, CardDescription, CardHeader } from "@/components/ui/card";
import { SITE } from "@/lib/content";

type Search = Promise<{ denied?: string }>;

async function Denied({ searchParams }: { searchParams: Search }) {
  if (!(await searchParams).denied) return null;
  return (
    <div className="mb-4 grid justify-items-start gap-2 rounded-lg border border-destructive/30 bg-destructive/5 p-3">
      <p className="text-sm text-destructive">That account doesn’t have access to the dashboard.</p>
      <SignOutButton label="Sign out of it" />
    </div>
  );
}

export default function LoginPage({ searchParams }: { searchParams: Search }) {
  return (
    <main className="relative grid min-h-svh place-items-center bg-sidebar p-4">
      <ThemeToggle className="absolute top-3 right-3 text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground" />
      <div className="w-full max-w-sm">
        <div className="mb-6 grid justify-items-center gap-3 text-sidebar-foreground">
          <Image src="/assets/event/logo-mark.png" alt="" width={56} height={56} className="size-14 rounded-2xl" unoptimized />
          <p className="brand text-lg font-semibold">{SITE.name}</p>
        </div>
        <Card>
          <CardHeader>
            <h1 className="text-xl font-semibold">Sign in</h1>
            <CardDescription>Studio staff only</CardDescription>
          </CardHeader>
          <CardContent>
            <Suspense>
              <Denied searchParams={searchParams} />
            </Suspense>
            <LoginForm />
          </CardContent>
        </Card>
        <p className="mt-4 text-center text-sm">
          {/* A full load is intended: the website is a separate root layout. */}
          {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
          <a href="/" className="text-sidebar-foreground/70 hover:text-sidebar-foreground">
            ← Back to the website
          </a>
        </p>
      </div>
    </main>
  );
}
