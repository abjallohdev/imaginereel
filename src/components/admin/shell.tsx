import Link from "next/link";
import type { ReactNode } from "react";
import { SignOutButton } from "./sign-out-button";
import { SITE } from "@/lib/content";

export function AdminShell({ email, children }: { email?: string; children: ReactNode }) {
  return (
    <>
      <div className="a-bar">
        <Link href="/admin">
          <span className="brand">{SITE.name}</span> · Admin
        </Link>
        <div className="a-row">
          <Link href="/">View site</Link>
          {email ? (
            <div className="a-row">
              <span className="a-muted">{email}</span>
              <SignOutButton />
            </div>
          ) : null}
        </div>
      </div>
      <main className="a-main">{children}</main>
    </>
  );
}
