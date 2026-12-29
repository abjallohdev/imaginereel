import type { Metadata } from "next";
import { LegalShell } from "@/components/legal/legal-shell";
import { PrivacyContent } from "@/components/legal/privacy-policy-content";

export const metadata: Metadata = {
  title: "Privacy Policy — iMAGiNEREEL STUDiOS",
  robots: { index: true, follow: true },
};

export default function Page() {
  return (
    <LegalShell path="/privacy-policy">
      <PrivacyContent />
    </LegalShell>
  );
}
