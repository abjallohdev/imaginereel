import type { Metadata, Viewport } from "next";
import { Inter } from "next/font/google";
import { connection } from "next/server";
import { Suspense, type ReactNode } from "react";
import { supabaseConfig } from "@/lib/admin/config";
// A third root layout: staff phones and the studio screen need neither the website nor the dashboard.
import "../globals.css";
import "../admin/admin.css";

const inter = Inter({ variable: "--font-sans", subsets: ["latin"], display: "swap" });

export const metadata: Metadata = {
  title: "Attendance — iMAGiNEREEL STUDiOS",
  robots: { index: false, follow: false },
  icons: { icon: "/assets/favicon.png" },
};

export const viewport: Viewport = { width: "device-width", initialScale: 1 };

async function Configured({ children }: { children: ReactNode }) {
  await connection();
  if (supabaseConfig()) return children;
  return <p className="p-8">Attendance isn’t connected yet. ADMIN.md has the steps.</p>;
}

export default function AttendanceLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className={inter.variable}>
      <body className="admin-theme antialiased">
        <Suspense fallback={<p className="p-8 text-muted-foreground">Loading…</p>}>
          <Configured>{children}</Configured>
        </Suspense>
      </body>
    </html>
  );
}
