import type { Metadata } from "next";
import { LegalShell } from "@/components/legal/legal-shell";
import { DisclaimerContent } from "@/components/legal/disclaimer-content";

export const metadata: Metadata = {
  title: "Disclaimer — iMAGiNEREEL STUDiOS",
  robots: { index: true, follow: true },
};

export default function Page() {
  return (
    <LegalShell path="/disclaimer">
      <DisclaimerContent />
    </LegalShell>
  );
}
