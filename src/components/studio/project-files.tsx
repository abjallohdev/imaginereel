"use client";

import { useCan } from "@/components/admin/permissions-provider";
import { useState } from "react";
import { ExternalLink, Paperclip, Trash2, Upload } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { prepareImage } from "@/lib/admin/resize";
import { removeProjectFile, uploadProjectFile } from "@/lib/studio/file-actions";
import { stageLabel, WORK_STAGES } from "@/lib/studio/pipeline";
import type { ProjectFile } from "@/lib/studio/types";

const STAGE_CHOICES = [{ value: "", label: "Any time" }, ...WORK_STAGES];

export function FileUpload({ projectId }: { projectId: string }) {
  const can = useCan();
  const [title, setTitle] = useState("");
  const [stage, setStage] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string>();
  // A new key empties the file box after a successful upload.
  const [round, setRound] = useState(0);

  async function send(chosen: File) {
    setBusy(true);
    setProblem(undefined);
    try {
      const ready = chosen.type.startsWith("image/") ? await prepareImage(chosen, 2400) : chosen;
      const form = new FormData();
      form.set("file", ready === chosen ? chosen : new File([ready], chosen.name, { type: ready.type }));
      form.set("projectId", projectId);
      form.set("title", title);
      form.set("stage", stage);
      const result = await uploadProjectFile(form);
      if (result.error) setProblem(result.error);
      else {
        setTitle("");
        setFile(null);
        setRound((n) => n + 1);
      }
    } catch {
      setProblem("Upload failed. Please try again.");
    }
    setBusy(false);
  }

  if (!can("work")) return null;

  return (
    <form
      className="grid items-end gap-3 sm:grid-cols-[1fr_1fr_12rem_auto]"
      onSubmit={(e) => {
        e.preventDefault();
        if (file) void send(file);
        else setProblem("Choose a file.");
      }}
    >
      <div className="grid gap-1.5">
        <Label htmlFor="upload-file">PDF or photo, up to 4 MB</Label>
        <Input
          key={round}
          id="upload-file"
          type="file"
          accept="application/pdf,image/jpeg,image/png,image/webp"
          onChange={(e) => setFile(e.target.files?.[0] ?? null)}
        />
      </div>
      <div className="grid gap-1.5">
        <Label htmlFor="upload-title">What it is (optional)</Label>
        <Input id="upload-title" maxLength={160} value={title} onChange={(e) => setTitle(e.target.value)} />
      </div>
      <div className="grid gap-1.5">
        <Label htmlFor="upload-stage">Stage</Label>
        <Select items={STAGE_CHOICES} value={stage} onValueChange={(v) => setStage(v ?? "")}>
          <SelectTrigger id="upload-stage" className="w-full">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {STAGE_CHOICES.map((o) => (
              <SelectItem key={o.value || "any"} value={o.value}>
                {o.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <Button type="submit" disabled={busy}>
        <Upload />
        {busy ? "Uploading…" : "Upload"}
      </Button>
      {problem ? (
        <p role="alert" className="text-sm text-destructive sm:col-span-4">
          {problem}
        </p>
      ) : null}
    </form>
  );
}

/** One file or link: open it, and (if allowed) remove it after a second click. */
export function FileRow({ file, canRemove, showStage }: { file: ProjectFile; canRemove: boolean; showStage?: boolean }) {
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string>();

  async function remove() {
    setBusy(true);
    const result = await removeProjectFile(file.id);
    setBusy(false);
    if (result.error) setProblem(result.error);
  }

  return (
    <div className="flex flex-wrap items-center gap-2 py-2.5">
      {file.link ? <ExternalLink className="size-4 text-muted-foreground" /> : <Paperclip className="size-4 text-muted-foreground" />}
      <div className="min-w-0 flex-1">
        <p className="font-medium break-words">{file.title}</p>
        <p className="text-xs break-words text-muted-foreground">
          {[showStage && file.stage ? stageLabel(file.stage) : null, file.link ? "Link" : file.file_name].filter(Boolean).join(" · ")}
        </p>
        {problem ? <p role="alert" className="text-xs text-destructive">{problem}</p> : null}
      </div>
      <a
        href={file.link ?? `/admin/projects/file/${file.id}`}
        target="_blank"
        rel="noopener noreferrer"
        aria-label={`Open ${file.title}`}
        className={buttonVariants({ variant: "ghost", size: "sm" })}
      >
        Open
      </a>
      {canRemove ? (
        confirming ? (
          <>
            <Button size="sm" variant="destructive" disabled={busy} onClick={() => void remove()}>
              Remove for good
            </Button>
            <Button size="sm" variant="outline" onClick={() => setConfirming(false)}>
              Keep
            </Button>
          </>
        ) : (
          <Button size="icon-sm" variant="ghost" aria-label={`Remove ${file.title}`} onClick={() => setConfirming(true)}>
            <Trash2 />
          </Button>
        )
      ) : null}
    </div>
  );
}
