import { Suspense } from "react";
import { PageHeader } from "@/components/admin/page-header";
import { SettingsForm } from "@/components/billing/settings-form";
import { BillingSetup } from "@/components/billing/setup-notice";
import { Skeleton } from "@/components/ui/skeleton";
import { requireArea } from "@/lib/admin/auth";
import type { Settings } from "@/lib/billing/types";

async function BillingDetails() {
  const { supabase } = await requireArea("money");
  const { data } = await supabase.from("billing_settings").select("*").maybeSingle();
  if (!data) return <BillingSetup />;
  const s = data as Settings;

  return (
    <>
      <PageHeader
        crumbs={[{ label: "Billing", href: "/admin/billing" }, { label: "Details" }]}
        title="Billing details"
        description="Printed on new quotes, invoices and receipts. Issued ones keep what they had."
      />
      <SettingsForm
        initial={{
          business_name: s.business_name,
          address: s.address,
          phone: s.phone,
          email: s.email,
          tax_name: s.tax_name,
          tax_rate: String(Number(s.tax_rate)),
          payment_instructions: s.payment_instructions,
          terms: s.terms,
          due_days: String(s.due_days),
        }}
      />
    </>
  );
}

export default function BillingSettingsPage() {
  return (
    <Suspense fallback={<Skeleton className="m-6 h-96" />}>
      <BillingDetails />
    </Suspense>
  );
}
