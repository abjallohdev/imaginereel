import { cookies } from "next/headers";
import { Suspense, type ReactNode } from "react";
import { AppSidebar } from "@/components/admin/app-sidebar";
import { PermissionsProvider } from "@/components/admin/permissions-provider";
import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar";
import { Skeleton } from "@/components/ui/skeleton";
import { requireMember } from "@/lib/admin/auth";

async function Frame({ children }: { children: ReactNode }) {
  // Each page checks access itself too; this one is for the sidebar's own data.
  const { supabase, user, role } = await requireMember();
  const [{ count }, store] = await Promise.all([
    supabase.from("leads").select("id", { count: "exact", head: true }).eq("status", "new"),
    cookies(),
  ]);

  return (
    <PermissionsProvider role={role}>
      <SidebarProvider defaultOpen={store.get("sidebar_state")?.value !== "false"}>
        <AppSidebar email={user.email ?? ""} newCount={count ?? 0} role={role} />
        <SidebarInset className="min-w-0">{children}</SidebarInset>
      </SidebarProvider>
    </PermissionsProvider>
  );
}

export default function DashboardLayout({ children }: { children: ReactNode }) {
  return (
    <Suspense fallback={<Skeleton className="m-6 h-[60svh]" />}>
      <Frame>{children}</Frame>
    </Suspense>
  );
}
