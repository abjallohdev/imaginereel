"use client";

import { useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { Plus, Trash2, Upload, X } from "lucide-react";
import { Controller, useFieldArray, useForm, type FieldPath } from "react-hook-form";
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
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { deleteEvent, saveEvent, uploadEventImage } from "@/lib/admin/event-actions";
import { eventSchema, type EventValues } from "@/lib/events";

const ErrorText = ({ children }: { children?: string }) =>
  children ? (
    <p className="text-sm text-destructive" role="alert">
      {children}
    </p>
  ) : null;

/** Preview, upload and remove for one image. The value is the image's address. */
function ImageField({
  label,
  hint,
  value,
  onChange,
  error,
}: {
  label: string;
  hint: string;
  value: string;
  onChange: (url: string) => void;
  error?: string;
}) {
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string>();
  const id = label.replace(/\W+/g, "-").toLowerCase();

  async function upload(file: File) {
    setProblem(undefined);
    if (file.size > 4 * 1024 * 1024) return setProblem("Images must be 4 MB or smaller.");
    setBusy(true);
    try {
      const form = new FormData();
      form.set("file", file);
      const result = await uploadEventImage(form);
      if (result.url) onChange(result.url);
      else setProblem(result.error);
    } catch {
      setProblem("Upload failed. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="grid content-start gap-2">
      <Label htmlFor={id}>{label}</Label>
      <div className="grid h-52 place-items-center overflow-hidden rounded-lg border border-dashed bg-muted/50">
        {value ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={value} alt={`${label} preview`} className="h-full w-full object-contain" />
        ) : (
          <span className="flex flex-col items-center gap-2 text-sm text-muted-foreground">
            <Upload className="size-5" />
            {busy ? "Uploading…" : "No image"}
          </span>
        )}
      </div>
      <Input
        id={id}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        disabled={busy}
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) void upload(file);
          e.target.value = "";
        }}
      />
      <div className="flex items-start justify-between gap-2">
        <p className="text-xs text-muted-foreground">{busy ? "Uploading…" : hint}</p>
        {value ? (
          <Button type="button" variant="ghost" size="sm" onClick={() => onChange("")}>
            <X />
            Remove
          </Button>
        ) : null}
      </div>
      <ErrorText>{problem ?? error}</ErrorText>
    </div>
  );
}

export function EventForm({ id, initial }: { id: string | null; initial: EventValues }) {
  const [message, setMessage] = useState<{ text: string; failed: boolean }>();
  const [deleting, setDeleting] = useState(false);
  const {
    register,
    control,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting, isDirty },
  } = useForm<EventValues>({ resolver: zodResolver(eventSchema), defaultValues: initial });
  const presentations = useFieldArray({ control, name: "presentations" });

  const input = (name: FieldPath<EventValues>, label: string, props: React.ComponentProps<typeof Input> = {}) => {
    const error = errors[name as keyof EventValues]?.message;
    return (
      <div className="grid content-start gap-2">
        <Label htmlFor={name}>{label}</Label>
        <Input id={name} aria-invalid={Boolean(error)} {...props} {...register(name)} />
        <ErrorText>{error}</ErrorText>
      </div>
    );
  };

  const toggle = (name: "published" | "popupEnabled", label: string, hint: string) => (
    <Controller
      control={control}
      name={name}
      render={({ field }) => (
        <div className="flex items-start justify-between gap-4">
          <div className="grid gap-1">
            <Label htmlFor={name}>{label}</Label>
            <p className="text-xs text-muted-foreground">{hint}</p>
          </div>
          <Switch id={name} checked={field.value} onCheckedChange={field.onChange} />
        </div>
      )}
    />
  );

  async function remove() {
    if (!id) return;
    setDeleting(true);
    const result = await deleteEvent(id);
    if (result.error) {
      setMessage({ text: result.error, failed: true });
      setDeleting(false);
      return;
    }
    // A full load, so the deleted event is not kept in the browser.
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination
    window.location.assign("/admin/events");
  }

  return (
    <form
      noValidate
      className="grid items-start gap-4 p-4 md:p-6 xl:grid-cols-3"
      onSubmit={(e) =>
        void handleSubmit(
          async (values) => {
            setMessage(undefined);
            const result = await saveEvent(id, values);
            if (result.error) return setMessage({ text: result.error, failed: true });
            // A new event gets its own address; a full load leaves the blank form behind.
            // eslint-disable-next-line @next/next/no-location-assign-relative-destination
            if (!id) return window.location.assign(`/admin/events/${result.id}`);
            reset(values);
            setMessage({ text: "Saved. The website is updated.", failed: false });
          },
          () => setMessage({ text: "Please check the highlighted fields.", failed: true }),
        )(e)
      }
    >
      <div className="grid min-w-0 gap-4 xl:col-span-2">
        <Card>
          <CardHeader>
            <CardTitle>Basics</CardTitle>
            <CardDescription>The headline visitors see</CardDescription>
          </CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-2">
            {input("name", "Name", { placeholder: "Frontier", maxLength: 24 })}
            {input("edition", "Edition", { placeholder: "2.0", maxLength: 8 })}
            {input("series", "Series", { placeholder: "ImagineFest for Creators", maxLength: 60 })}
            {input("tagline", "Tagline", { maxLength: 70 })}
            <div className="grid gap-2 sm:col-span-2">
              <Label htmlFor="summary">Summary</Label>
              <Textarea id="summary" rows={3} maxLength={220} aria-invalid={Boolean(errors.summary)} {...register("summary")} />
              <ErrorText>{errors.summary?.message}</ErrorText>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>When and where</CardTitle>
            <CardDescription>Times are GMT, Sierra Leone time</CardDescription>
          </CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-2">
            {input("startsAt", "Starts", { type: "datetime-local" })}
            {input("endsAt", "Ends", { type: "datetime-local" })}
            {input("venue", "Venue", { maxLength: 80 })}
            {input("entry", "Entry", { placeholder: "Free entry", maxLength: 20 })}
            <div className="grid gap-3 sm:col-span-2">
              <Label>Sessions (up to three)</Label>
              {presentations.fields.map((field, i) => (
                <div key={field.id} className="grid grid-cols-[1fr_1fr_auto] items-start gap-2">
                  <div className="grid gap-1">
                    <Input aria-label={`Session ${i + 1} name`} placeholder="Presentation 1" maxLength={24} {...register(`presentations.${i}.label`)} />
                    <ErrorText>{errors.presentations?.[i]?.label?.message}</ErrorText>
                  </div>
                  <div className="grid gap-1">
                    <Input aria-label={`Session ${i + 1} time`} placeholder="2:00 – 3:00 PM" maxLength={24} {...register(`presentations.${i}.time`)} />
                    <ErrorText>{errors.presentations?.[i]?.time?.message}</ErrorText>
                  </div>
                  <Button type="button" variant="ghost" size="icon" aria-label={`Remove session ${i + 1}`} onClick={() => presentations.remove(i)}>
                    <X />
                  </Button>
                </div>
              ))}
              {presentations.fields.length < 3 ? (
                <Button type="button" variant="outline" size="sm" className="justify-self-start" onClick={() => presentations.append({ label: "", time: "" })}>
                  <Plus />
                  Add session
                </Button>
              ) : null}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Who it’s for</CardTitle>
            <CardDescription>The second event section. Lists take one item per line.</CardDescription>
          </CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-2">
            {input("audience", "Audience word (“Made for …”)", { maxLength: 20 })}
            <div className="hidden sm:block" />
            {(["creators", "activities"] as const).map((name) => (
              <div key={name} className="grid content-start gap-2">
                <Label htmlFor={name}>{name === "creators" ? "Fields it covers" : "On the day"}</Label>
                <Textarea id={name} rows={6} aria-invalid={Boolean(errors[name])} {...register(name)} />
                <ErrorText>{errors[name]?.message}</ErrorText>
              </div>
            ))}
            {input("welcome", "Who is welcome", { maxLength: 120 })}
            {input("extras", "Extras", { maxLength: 120 })}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Images</CardTitle>
            <CardDescription>JPG, PNG or WebP, up to 4 MB. Save the event after uploading.</CardDescription>
          </CardHeader>
          <CardContent className="grid gap-6 sm:grid-cols-2">
            <Controller
              control={control}
              name="flyerUrl"
              render={({ field }) => (
                <ImageField label="Flyer" hint="Shown in the pop-up and flyer viewer." value={field.value} onChange={field.onChange} error={errors.flyerUrl?.message} />
              )}
            />
            <Controller
              control={control}
              name="portraitUrl"
              render={({ field }) => (
                <ImageField label="Section artwork" hint="Optional picture beside the details. Dark backgrounds blend best." value={field.value} onChange={field.onChange} error={errors.portraitUrl?.message} />
              )}
            />
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-4 xl:sticky xl:top-20">
        <Card>
          <CardHeader>
            <CardTitle>Visibility</CardTitle>
            <CardDescription>The site shows the next published event that hasn’t ended.</CardDescription>
          </CardHeader>
          <CardContent className="grid gap-5">
            {toggle("published", "Published", "Off keeps it a private draft.")}
            {toggle("popupEnabled", "Flyer pop-up", "Opens when someone visits the site.")}
            {input("popupUntil", "Stop the pop-up at (optional)", { type: "datetime-local" })}
            <p className="-mt-3 text-xs text-muted-foreground">Left empty, it stops when the event ends.</p>
            <Button type="submit" size="lg" disabled={isSubmitting}>
              {isSubmitting ? "Saving…" : id ? "Save changes" : "Create event"}
            </Button>
            {message ? (
              <p role="status" className={`text-sm ${message.failed ? "text-destructive" : "text-emerald-700 dark:text-emerald-400"}`}>
                {message.text}
              </p>
            ) : isDirty && id ? (
              <p className="text-sm text-amber-700 dark:text-amber-400">You have unsaved changes.</p>
            ) : null}
          </CardContent>
        </Card>

        {id ? (
          <AlertDialog>
            <AlertDialogTrigger render={<Button type="button" variant="destructive" className="justify-self-start" />}>
              <Trash2 />
              Delete event
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>Delete this event?</AlertDialogTitle>
                <AlertDialogDescription>
                  “{[initial.name, initial.edition].filter(Boolean).join(" ")}” will be permanently removed and
                  taken off the website. This cannot be undone.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>Keep it</AlertDialogCancel>
                <Button type="button" variant="destructive" disabled={deleting} onClick={() => void remove()}>
                  Delete permanently
                </Button>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        ) : null}
      </div>
    </form>
  );
}
