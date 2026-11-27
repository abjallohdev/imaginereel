"use client";

import { useState, type ReactElement, type ReactNode } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { Trash2 } from "lucide-react";
import { Controller, useForm } from "react-hook-form";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { ImageField } from "./image-field";
import { useCan } from "@/components/admin/permissions-provider";
import { deleteRecord, saveRecord } from "@/lib/studio/actions";
import { entity, schemaFor, toValues, type EntityName, type Option, type Values } from "@/lib/studio/entities";

type Props = {
  name: EntityName;
  /** An existing row to edit; omit to create. */
  record?: { id: string };
  /** Starting values for a new record, e.g. the day clicked in the calendar. */
  preset?: Values;
  /** Choices for selects the page fills in (rooms, projects …), by field name. */
  options?: Record<string, Option[]>;
  /** Fields not to show for this use. */
  hide?: string[];
  parent?: { project_id: string };
  canDelete?: boolean;
  trigger: ReactElement;
  children: ReactNode;
};

const INPUT_TYPE = { datetime: "datetime-local", date: "date", email: "email", tel: "tel", url: "url" } as const;

function RecordForm({ name, record, preset, options = {}, hide = [], parent, canDelete, close }: Omit<Props, "trigger" | "children"> & { close: () => void }) {
  const def = entity(name);
  const [problem, setProblem] = useState<string>();
  const [confirming, setConfirming] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const {
    register,
    control,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<Values>({
    resolver: zodResolver(schemaFor(name)),
    defaultValues: toValues(name, record, preset),
  });

  async function remove() {
    if (!record) return;
    setDeleting(true);
    const result = await deleteRecord(name, record.id);
    setDeleting(false);
    if (result.error) return setProblem(result.error);
    close();
  }

  return (
    <form
      noValidate
      className="grid gap-4"
      onSubmit={(e) =>
        void handleSubmit(async (values) => {
          setProblem(undefined);
          try {
            const result = await saveRecord(name, record?.id ?? null, values, parent);
            if (result.error) return setProblem(result.error);
            close();
          } catch {
            setProblem("Couldn’t reach the server. Please try again.");
          }
        })(e)
      }
    >
      <div className="grid gap-3 sm:grid-cols-2">
        {def.fields
          .filter((f) => !hide.includes(f.name))
          .map((f) => {
            const id = `${name}-${f.name}`;
            const error = errors[f.name]?.message as string | undefined;
            // A page may narrow a fixed list (say, by role); otherwise it fills the open ones.
            const choices = f.options
              ? (options[f.name] ?? f.options)
              : [...(f.required ? [] : [{ value: "", label: "None" }]), ...(options[f.name] ?? [])];
            return (
              <div key={f.name} className={`grid content-start gap-1.5 ${f.half ? "" : "sm:col-span-2"}`}>
                <Label htmlFor={id}>{f.label}</Label>
                {f.type === "image" ? (
                  <Controller
                    control={control}
                    name={f.name}
                    render={({ field }) => <ImageField id={id} value={field.value} onChange={field.onChange} />}
                  />
                ) : f.type === "select" ? (
                  <Controller
                    control={control}
                    name={f.name}
                    render={({ field }) => (
                      <Select items={choices} value={field.value === "" && f.required ? null : field.value} onValueChange={(v) => field.onChange(v ?? "")}>
                        <SelectTrigger id={id} className="w-full" aria-invalid={Boolean(error)}>
                          <SelectValue placeholder="Choose…" />
                        </SelectTrigger>
                        <SelectContent>
                          {choices.map((o) => (
                            <SelectItem key={o.value || "none"} value={o.value}>
                              {o.label}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    )}
                  />
                ) : f.type === "textarea" ? (
                  <Textarea id={id} rows={3} aria-invalid={Boolean(error)} {...register(f.name)} />
                ) : (
                  <Input
                    id={id}
                    type={INPUT_TYPE[f.type as keyof typeof INPUT_TYPE] ?? "text"}
                    inputMode={f.type === "money" ? "decimal" : undefined}
                    aria-invalid={Boolean(error)}
                    {...register(f.name)}
                  />
                )}
                {error ? <p className="text-xs text-destructive">{error}</p> : null}
              </div>
            );
          })}
      </div>

      {problem ? (
        <p role="alert" className="text-sm text-destructive">
          {problem}
        </p>
      ) : null}

      <div className="flex flex-wrap items-center justify-between gap-2">
        {record && canDelete ? (
          confirming ? (
            <span className="flex flex-wrap items-center gap-2 text-sm">
              Delete for good?
              <Button type="button" variant="destructive" size="sm" disabled={deleting} onClick={() => void remove()}>
                Delete permanently
              </Button>
              <Button type="button" variant="outline" size="sm" onClick={() => setConfirming(false)}>
                Keep
              </Button>
            </span>
          ) : (
            <Button type="button" variant="destructive" size="sm" onClick={() => setConfirming(true)}>
              <Trash2 />
              Delete
            </Button>
          )
        ) : (
          <span />
        )}
        <Button type="submit" disabled={isSubmitting}>
          {isSubmitting ? "Saving…" : record ? "Save changes" : `Add ${def.label}`}
        </Button>
      </div>
    </form>
  );
}

/** Create or edit one studio record in a dialog. */
export function RecordDialog({ trigger, children, ...props }: Props) {
  const [open, setOpen] = useState(false);
  const can = useCan();
  const def = entity(props.name);
  const label = def.label;
  // Not theirs to change: no button at all.
  if (!can(def.needs)) return null;
  const canDelete = Boolean(props.canDelete) && (def.deleteWithEdit || can("admin"));

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={trigger}>{children}</DialogTrigger>
      <DialogContent className="max-h-[92svh] overflow-y-auto sm:max-w-lg">
        <DialogTitle className="capitalize">
          {props.record ? "Edit" : "New"} {label}
        </DialogTitle>
        <DialogDescription className="sr-only">Details of this {label}</DialogDescription>
        {/* Mounted only while open, so it always starts from the latest values. */}
        {open ? <RecordForm {...props} canDelete={canDelete} close={() => setOpen(false)} /> : null}
      </DialogContent>
    </Dialog>
  );
}
