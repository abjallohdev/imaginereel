"use client";

import { Printer } from "lucide-react";
import { Button } from "@/components/ui/button";

/** A white sheet for printing or "Save as PDF", whatever theme the dashboard is in. */
export function Paper({ back, backLabel, children }: { back: string; backLabel: string; children: React.ReactNode }) {
  return (
    <div className="min-h-svh bg-neutral-200 p-4 text-neutral-900 print:bg-white print:p-0">
      <div className="mx-auto mb-4 flex max-w-3xl items-center justify-between gap-2 print:hidden">
        <a href={back} className="text-sm font-medium underline underline-offset-4">
          ← {backLabel}
        </a>
        <Button type="button" onClick={() => window.print()} className="bg-neutral-900 text-white hover:bg-neutral-700">
          <Printer />
          Print or save as PDF
        </Button>
      </div>
      <article className="mx-auto max-w-3xl bg-white p-6 text-sm shadow-lg sm:p-10 print:max-w-none print:p-0 print:shadow-none">
        {children}
      </article>
    </div>
  );
}
