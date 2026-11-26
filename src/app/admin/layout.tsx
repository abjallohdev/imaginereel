import type { Metadata } from "next";
import { Suspense, type ReactNode } from "react";
import { supabaseConfig } from "@/lib/admin/config";
import { connection } from "next/server";
import "@/styles/admin.css";

export const metadata: Metadata = {
  title: "Admin — iMAGiNEREEL STUDiOS",
  robots: { index: false, follow: false },
};

/** Environment variables are read per request, so adding them later needs no code change. */
async function Configured({ children }: { children: ReactNode }) {
  await connection();
  if (supabaseConfig()) return children;
  return (
    <main className="a-main">
      <h1>Dashboard not connected yet</h1>
      <p>Add the Supabase settings to the environment, then reload. ADMIN.md has the steps.</p>
    </main>
  );
}

export default function AdminLayout({ children }: { children: ReactNode }) {
  return (
    <div className="admin">
      <Suspense fallback={<p className="a-main">Loading…</p>}>
        <Configured>{children}</Configured>
      </Suspense>
    </div>
  );
}
