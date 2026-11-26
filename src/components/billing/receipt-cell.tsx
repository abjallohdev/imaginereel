"use client";

import { useState } from "react";
import { Loader2, Paperclip, Receipt, Upload } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import { prepareImage } from "@/lib/admin/resize";
import { uploadReceipt } from "@/lib/billing/actions";
import type { FinanceEntry } from "@/lib/studio/types";

/** In Finance: payments print a receipt; expenses keep a photo or PDF of theirs. */
export function ReceiptCell({ entry }: { entry: FinanceEntry }) {
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string>();

  if (entry.kind === "income" && entry.receipt_number) {
    return (
      <a href={`/admin/print/receipt/${entry.id}`} className={buttonVariants({ variant: "ghost", size: "sm" })}>
        <Receipt />
        {entry.receipt_number}
      </a>
    );
  }
  if (entry.kind !== "expense") return null;

  async function upload(file: File) {
    setBusy(true);
    setProblem(undefined);
    try {
      const form = new FormData();
      // Photos are shrunk; PDFs go as they are.
      form.set("file", file.type.startsWith("image/") ? await prepareImage(file, 2000) : file);
      const result = await uploadReceipt(entry.id, form);
      if (result.error) setProblem(result.error);
    } catch {
      setProblem("Upload failed.");
    }
    setBusy(false);
  }

  return (
    <span className="inline-flex flex-wrap items-center gap-1">
      {entry.receipt_path ? (
        <a href={`/admin/finance/receipt/${entry.id}`} target="_blank" rel="noopener" className={buttonVariants({ variant: "ghost", size: "sm" })}>
          <Paperclip />
          View
        </a>
      ) : null}
      <Button variant="ghost" size={entry.receipt_path ? "icon-sm" : "sm"} disabled={busy} render={<label />} nativeButton={false}>
        {busy ? <Loader2 className="animate-spin" /> : <Upload />}
        <span className={entry.receipt_path ? "sr-only" : ""}>{entry.receipt_path ? "Replace receipt" : "Add receipt"}</span>
        <input
          type="file"
          className="sr-only"
          accept="image/jpeg,image/png,image/webp,application/pdf"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) void upload(file);
            e.target.value = "";
          }}
        />
      </Button>
      {problem ? <span role="alert" className="text-xs text-destructive">{problem}</span> : null}
    </span>
  );
}
