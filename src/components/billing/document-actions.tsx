"use client";

import { useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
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
import { Dialog, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { decideQuote, deleteDraft, invoiceFromQuote, recordPayment, voidInvoice } from "@/lib/billing/actions";
import { paymentSchema, type PaymentValues } from "@/lib/billing/schemas";
import { METHODS } from "@/lib/billing/types";
import { Choice, FieldShell } from "./fields";

type Result = { error?: string; id?: string };

function useAction() {
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string>();
  async function run(action: () => Promise<Result>, then?: (result: Result) => void) {
    setBusy(true);
    setProblem(undefined);
    const result = await action();
    setBusy(false);
    if (result.error) return setProblem(result.error);
    then?.(result);
  }
  return { busy, problem, run };
}

const Problem = ({ children }: { children?: string }) =>
  children ? (
    <p role="alert" className="w-full text-sm text-destructive">
      {children}
    </p>
  ) : null;

export function QuoteActions({ id, status, invoiceId }: { id: string; status: string; invoiceId: string | null }) {
  const { busy, problem, run } = useAction();
  return (
    <>
      {status === "sent" ? (
        <>
          <Button disabled={busy} onClick={() => void run(() => decideQuote(id, "accepted"))}>
            Mark accepted
          </Button>
          <Button variant="outline" disabled={busy} onClick={() => void run(() => decideQuote(id, "declined"))}>
            Mark declined
          </Button>
        </>
      ) : null}
      {status === "accepted" && !invoiceId ? (
        <Button
          disabled={busy}
          // eslint-disable-next-line @next/next/no-location-assign-relative-destination
          onClick={() => void run(() => invoiceFromQuote(id), (r) => window.location.assign(`/admin/billing/${r.id}`))}
        >
          Create invoice
        </Button>
      ) : null}
      <Problem>{problem}</Problem>
    </>
  );
}

/** A destructive step behind a confirmation. */
function Confirm({ label, title, body, action, after }: { label: string; title: string; body: string; action: () => Promise<Result>; after?: () => void }) {
  const [open, setOpen] = useState(false);
  const { busy, problem, run } = useAction();
  return (
    <AlertDialog open={open} onOpenChange={setOpen}>
      <AlertDialogTrigger render={<Button variant="destructive" />}>{label}</AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{title}</AlertDialogTitle>
          <AlertDialogDescription>{body}</AlertDialogDescription>
        </AlertDialogHeader>
        <Problem>{problem}</Problem>
        <AlertDialogFooter>
          <AlertDialogCancel>Keep it</AlertDialogCancel>
          <Button variant="destructive" disabled={busy} onClick={() => void run(action, () => { setOpen(false); after?.(); })}>
            {label}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

export const VoidInvoice = ({ id, number }: { id: string; number: string }) => (
  <Confirm
    label="Void invoice"
    title={`Void ${number}?`}
    body="It stays on file, marked void, and its agreed fee is removed from Finance. This cannot be undone."
    action={() => voidInvoice(id)}
  />
);

export const DeleteDraft = ({ id }: { id: string }) => (
  <Confirm
    label="Delete draft"
    title="Delete this draft?"
    body="It has no number yet and will be permanently removed."
    action={() => deleteDraft(id)}
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination
    after={() => window.location.assign("/admin/billing")}
  />
);

function PaymentForm({ invoiceId, balance, today, close }: { invoiceId: string; balance: number; today: string; close: () => void }) {
  const { busy, problem, run } = useAction();
  const {
    register,
    control,
    handleSubmit,
    formState: { errors },
  } = useForm<PaymentValues>({
    resolver: zodResolver(paymentSchema),
    defaultValues: { amount: String(balance), entry_date: today, method: "Bank transfer" },
  });
  return (
    <form noValidate className="grid gap-3" onSubmit={(e) => void handleSubmit((v) => run(() => recordPayment(invoiceId, v), close))(e)}>
      <FieldShell id="pay-amount" label="Amount received" error={errors.amount?.message}>
        <Input id="pay-amount" inputMode="decimal" {...register("amount")} />
      </FieldShell>
      <FieldShell id="pay-date" label="Date" error={errors.entry_date?.message}>
        <Input id="pay-date" type="date" {...register("entry_date")} />
      </FieldShell>
      <Choice control={control} name="method" label="Paid by" options={METHODS.map((m) => ({ value: m, label: m }))} />
      <Problem>{problem}</Problem>
      <Button type="submit" disabled={busy}>
        Record payment
      </Button>
    </form>
  );
}

export function RecordPayment(props: { invoiceId: string; balance: number; today: string }) {
  const [open, setOpen] = useState(false);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={<Button />}>Record payment</DialogTrigger>
      <DialogContent>
        <DialogTitle>Record a payment</DialogTitle>
        <DialogDescription className="sr-only">Money received against this invoice</DialogDescription>
        {open ? <PaymentForm {...props} close={() => setOpen(false)} /> : null}
      </DialogContent>
    </Dialog>
  );
}
