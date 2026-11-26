"use client";

import { useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { Plus, Send, X } from "lucide-react";
import { useFieldArray, useForm, useWatch } from "react-hook-form";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { saveDocument } from "@/lib/billing/actions";
import { documentSchema, type DocumentValues } from "@/lib/billing/schemas";
import { docTitle, type Kind } from "@/lib/billing/types";
import type { Currency, Option } from "@/lib/studio/entities";
import { money } from "@/lib/studio/money";
import { Choice, FieldShell } from "./fields";

type Props = {
  id: string | null;
  kind: Kind;
  initial: DocumentValues;
  clients: Option[];
  projects: (Option & { clientId: string | null })[];
  /** Projects that already have a hand-entered agreed fee: issuing an invoice would add another. */
  alreadyAgreed: string[];
};

const cents = (quantity: string, price: string) => Math.round((Number(quantity) || 0) * (Number(price) || 0) * 100);

export function DocumentEditor({ id, kind, initial, clients, projects, alreadyAgreed }: Props) {
  const [problem, setProblem] = useState<string>();
  const [saved, setSaved] = useState(false);
  const [confirm, setConfirm] = useState<DocumentValues>();
  const {
    register,
    control,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<DocumentValues>({ resolver: zodResolver(documentSchema), defaultValues: initial });
  const lines = useFieldArray({ control, name: "items" });
  const watched = useWatch({ control });

  const subtotal = (watched.items ?? []).reduce((total, l) => total + cents(l.quantity ?? "", l.price ?? ""), 0);
  const tax = Math.round((subtotal * (Number(watched.tax_rate) || 0)) / 100);
  const show = (value: number) => money(value / 100, (watched.currency ?? "SLE") as Currency);
  const name = docTitle(kind).toLowerCase();

  async function save(values: DocumentValues, issue: boolean) {
    setProblem(undefined);
    setSaved(false);
    const result = await saveDocument(id, kind, values, issue);
    setConfirm(undefined);
    if (result.error) setProblem(result.error);
    // A new document, or one just issued, has its own page to show.
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination
    if (result.id && (!id || (issue && !result.error))) return window.location.assign(`/admin/billing/${result.id}`);
    if (!result.error) {
      reset(values);
      setSaved(true);
    }
  }

  const projectOptions = [
    { value: "", label: "None" },
    ...projects.filter((p) => !p.clientId || p.clientId === watched.client_id),
  ];

  return (
    <form noValidate className="grid items-start gap-4 p-4 md:p-6 xl:grid-cols-3" onSubmit={(e) => void handleSubmit((v) => save(v, false))(e)}>
      <div className="grid min-w-0 gap-4 xl:col-span-2">
        <Card>
          <CardContent className="grid gap-4 sm:grid-cols-2">
            <Choice control={control} name="client_id" label="Client" options={clients} error={errors.client_id?.message} />
            <Choice control={control} name="project_id" label="Project (optional)" options={projectOptions} error={errors.project_id?.message} />
            <FieldShell id="issue_date" label="Date" error={errors.issue_date?.message}>
              <Input id="issue_date" type="date" {...register("issue_date")} />
            </FieldShell>
            <FieldShell id="due_date" label={kind === "quote" ? "Valid until" : "Payment due"} error={errors.due_date?.message}>
              <Input id="due_date" type="date" {...register("due_date")} />
            </FieldShell>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Lines</CardTitle>
            <CardDescription>What the client is paying for</CardDescription>
          </CardHeader>
          <CardContent className="grid gap-3">
            {lines.fields.map((field, i) => (
              <div key={field.id} className="grid grid-cols-[1fr_1fr_auto] items-start gap-2 sm:grid-cols-[1fr_5rem_8rem_auto]">
                <div className="col-span-3 grid gap-1 sm:col-span-1">
                  <Input placeholder="Description" aria-label={`Line ${i + 1} description`} maxLength={200} {...register(`items.${i}.description`)} />
                  <p className="text-xs text-destructive empty:hidden">{errors.items?.[i]?.description?.message}</p>
                </div>
                <div className="grid gap-1">
                  <Input inputMode="decimal" aria-label={`Line ${i + 1} quantity`} placeholder="Qty" {...register(`items.${i}.quantity`)} />
                  <p className="text-xs text-destructive empty:hidden">{errors.items?.[i]?.quantity?.message}</p>
                </div>
                <div className="grid gap-1">
                  <Input inputMode="decimal" aria-label={`Line ${i + 1} price`} placeholder="Unit price" {...register(`items.${i}.price`)} />
                  <p className="text-xs text-destructive empty:hidden">{errors.items?.[i]?.price?.message}</p>
                </div>
                <Button type="button" variant="ghost" size="icon" aria-label={`Remove line ${i + 1}`} disabled={lines.fields.length === 1} onClick={() => lines.remove(i)}>
                  <X />
                </Button>
              </div>
            ))}
            <Button type="button" variant="outline" size="sm" className="justify-self-start" onClick={() => lines.append({ description: "", quantity: "1", price: "" })}>
              <Plus />
              Add line
            </Button>
          </CardContent>
        </Card>

        <Card>
          <CardContent>
            <FieldShell id="notes" label="Note to the client (optional)" error={errors.notes?.message}>
              <Textarea id="notes" rows={3} {...register("notes")} />
            </FieldShell>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-4 xl:sticky xl:top-20">
        <Card>
          <CardContent className="grid gap-4">
            <Choice control={control} name="currency" label="Currency" options={[{ value: "SLE", label: "Leones (SLE)" }, { value: "USD", label: "US dollars (USD)" }]} />
            <div className="grid grid-cols-2 gap-3">
              <FieldShell id="tax_name" label="Tax name" error={errors.tax_name?.message}>
                <Input id="tax_name" placeholder="None" {...register("tax_name")} />
              </FieldShell>
              <FieldShell id="tax_rate" label="Rate %" error={errors.tax_rate?.message}>
                <Input id="tax_rate" inputMode="decimal" {...register("tax_rate")} />
              </FieldShell>
            </div>
            <dl className="grid gap-1 border-t pt-3 text-sm tabular-nums">
              <div className="flex justify-between"><dt className="text-muted-foreground">Subtotal</dt><dd>{show(subtotal)}</dd></div>
              {tax ? <div className="flex justify-between"><dt className="text-muted-foreground">{watched.tax_name || "Tax"}</dt><dd>{show(tax)}</dd></div> : null}
              <div className="flex justify-between text-lg font-semibold"><dt>Total</dt><dd data-testid="total">{show(subtotal + tax)}</dd></div>
            </dl>
            <Button type="button" disabled={isSubmitting} onClick={() => void handleSubmit((v) => setConfirm(v))()}>
              <Send />
              Issue {name}
            </Button>
            <Button type="submit" variant="outline" disabled={isSubmitting}>
              Save draft
            </Button>
            {problem ? <p role="alert" className="text-sm text-destructive">{problem}</p> : null}
            {saved ? <p role="status" className="text-sm text-emerald-700 dark:text-emerald-400">Draft saved.</p> : null}
          </CardContent>
        </Card>
      </div>

      <AlertDialog open={Boolean(confirm)} onOpenChange={(open) => !open && setConfirm(undefined)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Issue this {name}?</AlertDialogTitle>
            <AlertDialogDescription>
              It gets its number and can no longer be edited.
              {kind === "invoice" ? " The total is recorded in Finance as an agreed fee." : ""}
              {kind === "invoice" && confirm?.project_id && alreadyAgreed.includes(confirm.project_id)
                ? " This project already has an agreed fee typed into Finance: delete that entry, or it will count twice."
                : ""}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Not yet</AlertDialogCancel>
            <Button type="button" disabled={isSubmitting} onClick={() => confirm && void save(confirm, true)}>
              Issue {name}
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </form>
  );
}
