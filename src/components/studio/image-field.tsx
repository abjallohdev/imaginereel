"use client";

import { useState } from "react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { prepareImage } from "@/lib/admin/resize";
import { uploadPortfolioImage } from "@/lib/studio/actions";

/** Pick a photo: it is shrunk in the browser, uploaded, and its address becomes the value. */
export function ImageField({ id, value, onChange }: { id: string; value: string; onChange: (url: string) => void }) {
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string>();

  async function upload(file: File) {
    setBusy(true);
    setProblem(undefined);
    try {
      const form = new FormData();
      form.set("file", await prepareImage(file));
      const result = await uploadPortfolioImage(form);
      if (result.url) onChange(result.url);
      else setProblem(result.error);
    } catch {
      setProblem("Upload failed. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="grid gap-2">
      {value ? (
        <div className="flex items-end gap-2">
          {/* eslint-disable-next-line @next/next/no-img-element -- a storage address, not a build-time asset */}
          <img src={value} alt="" className="h-24 w-40 rounded-md border object-cover" />
          <Button type="button" variant="outline" size="sm" onClick={() => onChange("")}>
            Remove
          </Button>
        </div>
      ) : null}
      <Input
        id={id}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        disabled={busy}
        onChange={(e) => {
          const file = e.target.files?.[0];
          e.target.value = "";
          if (file) void upload(file);
        }}
      />
      <p className="text-xs text-muted-foreground" role="status">
        {busy ? "Uploading…" : (problem ?? "Use finished, shareable pictures only.")}
      </p>
    </div>
  );
}
