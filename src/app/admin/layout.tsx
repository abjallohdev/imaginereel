import type { Metadata, Viewport } from "next";
import { Inter } from "next/font/google";
import { connection } from "next/server";
import { Suspense, type ReactNode } from "react";
import { ThemeProvider } from "@/components/admin/theme-provider";
import { TooltipProvider } from "@/components/ui/tooltip";
import { supabaseConfig } from "@/lib/admin/config";
// The dashboard is its own root layout: none of the marketing site's global styles load here.
import "../globals.css";
import "./admin.css";

const inter = Inter({ variable: "--font-sans", subsets: ["latin"], display: "swap" });

export const metadata: Metadata = {
  title: "Admin — iMAGiNEREEL STUDiOS",
  robots: { index: false, follow: false },
  icons: { icon: "/assets/favicon.png" },
};

export const viewport: Viewport = { width: "device-width", initialScale: 1 };

/** Environment variables are read per request, so adding them later needs no code change. */
async function Configured({ children }: { children: ReactNode }) {
  await connection();
  if (supabaseConfig()) return children;
  return (
    <main className="mx-auto max-w-lg p-8">
      <h1 className="text-xl font-semibold">Dashboard not connected yet</h1>
      <p className="mt-2 text-muted-foreground">
        Add the Supabase settings to the environment, then reload. ADMIN.md has the steps.
      </p>
    </main>
  );
}

export default function AdminRootLayout({ children }: { children: ReactNode }) {
  return (
    // next-themes sets the class before React loads, so <html> is expected to differ.
    <html lang="en" className={inter.variable} suppressHydrationWarning>
      <body className="admin-theme antialiased">
        <ThemeProvider attribute="class" defaultTheme="system" enableSystem disableTransitionOnChange storageKey="admin-theme">
        <TooltipProvider>
          <Suspense fallback={<p className="p-8 text-muted-foreground">Loading…</p>}>
            <Configured>{children}</Configured>
          </Suspense>
        </TooltipProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
