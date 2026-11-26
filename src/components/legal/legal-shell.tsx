import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import { Analytics } from "@/components/site/analytics";
import { SITE } from "@/lib/content";

export function LegalShell({ children }: { children: ReactNode }) {
  return (
    <div className="legal">
      <header className="top">
        <Link href="/" aria-label={`${SITE.name} home`}>
          <Image src="/assets/wordmark.png" alt={SITE.name} width={1600} height={162} unoptimized />
        </Link>
        <Link className="back" href="/">
          ← Back to {SITE.shortName}
        </Link>
      </header>
      <main>{children}</main>
      <Analytics />
    </div>
  );
}
