import type { ReactNode } from "react";
import { Analytics } from "@/components/site/analytics";
import { SiteMenu } from "@/components/site/site-menu";

export function LegalShell({ path, children }: { path: "/privacy-policy" | "/disclaimer"; children: ReactNode }) {
  return (
    <>
      <SiteMenu path={path} />
      <div className="legal">
        <main>{children}</main>
        <Analytics />
      </div>
    </>
  );
}
