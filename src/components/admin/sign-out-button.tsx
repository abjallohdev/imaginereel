"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { signOut } from "@/lib/admin/actions";

export function SignOutButton({ label = "Sign out" }: { label?: string }) {
  const [busy, setBusy] = useState(false);
  return (
    <Button
      type="button"
      variant="outline"
      size="sm"
      disabled={busy}
      onClick={async () => {
        setBusy(true);
        await signOut();
        // A full load, so no enquiry data or old redirects survive in the browser.
        window.location.replace("/admin/login");
      }}
    >
      {label}
    </Button>
  );
}
