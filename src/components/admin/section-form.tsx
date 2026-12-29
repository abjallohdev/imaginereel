"use client";

import { useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { ImageUp, RotateCcw } from "lucide-react";
import { Controller, useForm } from "react-hook-form";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { resetSection, saveSection, uploadSiteImage } from "@/lib/admin/content-actions";
import { prepareImage } from "@/lib/admin/resize";
import { section, sectionSchema, type ContentField, type SectionKey, type SectionValues } from "@/lib/site-content";

const FOCUS = [
  { value: "left", label: "Left side" },
  { value: "center", label: "Centre" },
  { value: "right", label: "Right side" },
];

function ImageInput({
  field,
  value,
  onChange,
  error,
}: {
  field: ContentField;
  value: string;
  onChange: (url: string) => void;
  error?: string;
}) {
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string>();

  async function upload(file: File) {
    setProblem(undefined);
    setBusy(true);
    try {
      const form = new FormData();
      form.set("file", await prepareImage(file));
      const result = await uploadSiteImage(form);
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
      <Label htmlFor={field.name}>{field.label}</Label>
      <div className="aspect-video overflow-hidden rounded-lg border bg-muted">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={value} alt={`${field.label} preview`} className="h-full w-full object-cover" />
      </div>
      <Input
        id={field.name}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        disabled={busy}
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) void upload(file);
          e.target.value = "";
        }}
      />
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
          <ImageUp className="size-3.5" />
          {busy ? "Uploading…" : "A wide photo, 2000px or more, subject near the middle."}
        </p>
        {value !== field.default ? (
          <Button type="button" variant="ghost" size="sm" onClick={() => onChange(field.default)}>
            Use built-in image
          </Button>
        ) : null}
      </div>
      {problem || error ? (
        <p role="alert" className="text-sm text-destructive">
          {problem ?? error}
        </p>
      ) : null}
    </div>
  );
}

export function SectionForm({
  sectionKey,
  initial,
  edited,
}: {
  sectionKey: SectionKey;
  initial: SectionValues;
  edited: boolean;
}) {
  const def = section(sectionKey);
  const [message, setMessage] = useState<{ text: string; failed: boolean }>();
  const [resetting, setResetting] = useState(false);
  const {
    register,
    control,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting, isDirty },
  } = useForm<SectionValues>({ resolver: zodResolver(sectionSchema(sectionKey)), defaultValues: initial });

  const images = def.fields.filter((f) => f.type === "image");
  const words = def.fields.filter((f) => f.type !== "image");
  const errorFor = (name: string) => errors[name]?.message as string | undefined;

  async function restore() {
    setResetting(true);
    const result = await resetSection(sectionKey);
    if (result.error) {
      setResetting(false);
      return setMessage({ text: result.error, failed: true });
    }
    // A full load, so the form starts again from the built-in content.
    window.location.reload();
  }

  return (
    <form
      noValidate
      className="grid items-start gap-4 p-4 md:p-6 xl:grid-cols-2"
      onSubmit={(e) =>
        void handleSubmit(
          async (values) => {
            setMessage(undefined);
            const result = await saveSection(sectionKey, values);
            if (result.error) return setMessage({ text: result.error, failed: true });
            reset(values);
            setMessage({ text: "Saved. The website is updated.", failed: false });
          },
          () => setMessage({ text: "Please check the highlighted fields.", failed: true }),
        )(e)
      }
    >
      <Card>
        <CardHeader>
          <CardTitle>{words.every((f) => f.type === "url") ? "Addresses" : "Words"}</CardTitle>
          <CardDescription>{def.hint}</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-2">
          {words.map((f) => (
            <div key={f.name} className={`grid content-start gap-1.5 ${f.half ? "" : "sm:col-span-2"}`}>
              <Label htmlFor={f.name}>{f.label}</Label>
              {f.type === "focus" ? (
                <Controller
                  control={control}
                  name={f.name}
                  render={({ field }) => (
                    <Select items={FOCUS} value={field.value} onValueChange={(v) => field.onChange(v ?? "center")}>
                      <SelectTrigger id={f.name} className="w-full">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {FOCUS.map((o) => (
                          <SelectItem key={o.value} value={o.value}>
                            {o.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  )}
                />
              ) : f.type === "textarea" || f.type === "lines" ? (
                <Textarea id={f.name} rows={f.type === "lines" ? 5 : 4} aria-invalid={Boolean(errorFor(f.name))} {...register(f.name)} />
              ) : (
                <Input id={f.name} maxLength={f.max} type={f.type === "url" ? "url" : "text"} placeholder={f.type === "url" ? "https://" : undefined} aria-invalid={Boolean(errorFor(f.name))} {...register(f.name)} />
              )}
              {errorFor(f.name) ? <p className="text-xs text-destructive">{errorFor(f.name)}</p> : null}
            </div>
          ))}
        </CardContent>
      </Card>

      <div className="grid gap-4 xl:sticky xl:top-20">
        {images.map((f) => (
          <Card key={f.name}>
            <CardContent>
              <Controller
                control={control}
                name={f.name}
                render={({ field }) => (
                  <ImageInput field={f} value={field.value} onChange={field.onChange} error={errorFor(f.name)} />
                )}
              />
            </CardContent>
          </Card>
        ))}
        <Card>
          <CardContent className="grid gap-3">
            <Button type="submit" size="lg" disabled={isSubmitting}>
              {isSubmitting ? "Saving…" : "Save changes"}
            </Button>
            {message ? (
              <p
                role="status"
                className={`text-sm ${message.failed ? "text-destructive" : "text-emerald-700 dark:text-emerald-400"}`}
              >
                {message.text}
              </p>
            ) : null}
            {isDirty ? <p className="text-sm text-amber-700 dark:text-amber-400">You have unsaved changes.</p> : null}
            {edited ? (
              <AlertDialog>
                <AlertDialogTrigger render={<Button type="button" variant="outline" />}>
                  <RotateCcw />
                  Restore original
                </AlertDialogTrigger>
                <AlertDialogContent>
                  <AlertDialogHeader>
                    <AlertDialogTitle>Restore the original content?</AlertDialogTitle>
                    <AlertDialogDescription>
                      Your saved changes to “{def.label}” will be discarded.
                    </AlertDialogDescription>
                  </AlertDialogHeader>
                  <AlertDialogFooter>
                    <AlertDialogCancel>Keep my edits</AlertDialogCancel>
                    <Button type="button" variant="destructive" disabled={resetting} onClick={() => void restore()}>
                      Restore original
                    </Button>
                  </AlertDialogFooter>
                </AlertDialogContent>
              </AlertDialog>
            ) : null}
          </CardContent>
        </Card>
      </div>
    </form>
  );
}
