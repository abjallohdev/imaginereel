"use client";

import { useCan } from "@/components/admin/permissions-provider";
import { useState } from "react";
import { Loader2, Paperclip, Upload } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import { prepareImage } from "@/lib/admin/resize";
import { uploadAgreementFile } from "@/lib/studio/legal-actions";

export function AgreementFile({ id, title, hasFile }: { id: string; title: string; hasFile: boolean }) {
  const can = useCan();
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string>();

  async function upload(file: File) {
    setBusy(true);
    setProblem(undefined);
    try {
      const form = new FormData();
      // Photographed pages are shrunk, keeping their name; PDFs go as they are.
      const ready = file.type.startsWith("image/") ? await prepareImage(file, 2400) : file;
      form.set("file", ready === file ? file : new File([ready], file.name, { type: ready.type }));
      const result = await uploadAgreementFile(id, form);
      if (result.error) setProblem(result.error);
    } catch {
      setProblem("Upload failed.");
    }
    setBusy(false);
  }

  return (
    <span className="relative z-10 inline-flex flex-wrap items-center gap-1">
      {hasFile ? (
        <a href={`/admin/legal/file/${id}`} target="_blank" rel="noopener" aria-label={`Open file for ${title}`} className={buttonVariants({ variant: "ghost", size: "sm" })}>
          <Paperclip />
          Open
        </a>
      ) : null}
      {can("paperwork") ? (
      <Button variant="ghost" size={hasFile ? "icon-sm" : "sm"} disabled={busy} render={<label />} nativeButton={false}>
        {busy ? <Loader2 className="animate-spin" /> : <Upload />}
        <span className={hasFile ? "sr-only" : ""}>{hasFile ? `Replace file for ${title}` : "Attach"}</span>
        <input
          type="file"
          className="sr-only"
          accept="application/pdf,image/jpeg,image/png,image/webp"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) void upload(file);
            e.target.value = "";
          }}
        />
      </Button>
      ) : null}
      {problem ? <span role="alert" className="text-xs text-destructive">{problem}</span> : null}
    </span>
  );
}
