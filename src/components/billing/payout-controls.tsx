"use client";

import { useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { createPayout, deletePayout, saveRate, setPayout } from "@/lib/billing/actions";
import { payoutSchema, rateSchema, type PayoutValues, type RateValues } from "@/lib/billing/schemas";
import { METHODS } from "@/lib/billing/types";
import type { Option } from "@/lib/studio/entities";
import { Choice, FieldShell } from "./fields";

type Result = { error?: string };
const CURRENCY = [{ value: "SLE", label: "SLE" }, { value: "USD", label: "USD" }];

function Popup({ label, title, variant = "default", children }: { label: React.ReactNode; title: string; variant?: "default" | "outline" | "ghost"; children: (close: () => void) => React.ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={<Button size="sm" variant={variant} />}>{label}</DialogTrigger>
      <DialogContent>
        <DialogTitle>{title}</DialogTitle>
        <DialogDescription className="sr-only">{title}</DialogDescription>
        {open ? children(() => setOpen(false)) : null}
      </DialogContent>
    </Dialog>
  );
}

function useSubmit(close: () => void) {
  const [problem, setProblem] = useState<string>();
  const [busy, setBusy] = useState(false);
  const run = async (action: () => Promise<Result>) => {
    setBusy(true);
    setProblem(undefined);
    const result = await action();
    setBusy(false);
    if (result.error) return setProblem(result.error);
    close();
  };
  const alert = problem ? <p role="alert" className="text-sm text-destructive">{problem}</p> : null;
  return { run, busy, alert };
}

function RateForm({ crewId, initial, close }: { crewId: string; initial: RateValues; close: () => void }) {
  const { run, busy, alert } = useSubmit(close);
  const { register, control, handleSubmit, formState: { errors } } = useForm<RateValues>({ resolver: zodResolver(rateSchema), defaultValues: initial });
  return (
    <form noValidate className="grid gap-3" onSubmit={(e) => void handleSubmit((v) => run(() => saveRate(crewId, v)))(e)}>
      <FieldShell id="rate" label="Rate" error={errors.rate?.message}>
        <Input id="rate" inputMode="decimal" {...register("rate")} />
      </FieldShell>
      <div className="grid grid-cols-2 gap-3">
        <Choice control={control} name="unit" label="Per" options={[{ value: "day", label: "Day" }, { value: "hour", label: "Hour" }]} />
        <Choice control={control} name="currency" label="Currency" options={CURRENCY} />
      </div>
      {alert}
      <Button type="submit" disabled={busy}>Save rate</Button>
    </form>
  );
}

export const RateDialog = ({ crewId, name, initial, has }: { crewId: string; name: string; initial: RateValues; has: boolean }) => (
  <Popup label={has ? "Change rate" : "Set rate"} title={`Rate for ${name}`} variant="outline">
    {(close) => <RateForm crewId={crewId} initial={initial} close={close} />}
  </Popup>
);

type PayoutFormProps = { initial: PayoutValues; allocationId: string | null; crew: Option[]; projects: Option[] };

function PayoutForm({ initial, allocationId, crew, projects, close }: PayoutFormProps & { close: () => void }) {
  const { run, busy, alert } = useSubmit(close);
  const { register, control, handleSubmit, formState: { errors } } = useForm<PayoutValues>({ resolver: zodResolver(payoutSchema), defaultValues: initial });
  return (
    <form noValidate className="grid gap-3" onSubmit={(e) => void handleSubmit((v) => run(() => createPayout(v, allocationId)))(e)}>
      <Choice control={control} name="crew_id" label="Person" options={crew} error={errors.crew_id?.message} />
      <FieldShell id="description" label="For" error={errors.description?.message}>
        <Input id="description" {...register("description")} />
      </FieldShell>
      <div className="grid grid-cols-2 gap-3">
        <FieldShell id="amount" label="Amount" error={errors.amount?.message}>
          <Input id="amount" inputMode="decimal" {...register("amount")} />
        </FieldShell>
        <Choice control={control} name="currency" label="Currency" options={CURRENCY} />
      </div>
      <FieldShell id="work_date" label="Date of work" error={errors.work_date?.message}>
        <Input id="work_date" type="date" {...register("work_date")} />
      </FieldShell>
      <Choice control={control} name="project_id" label="Project (optional)" options={[{ value: "", label: "None" }, ...projects]} />
      {alert}
      <Button type="submit" disabled={busy}>Add payout</Button>
    </form>
  );
}

export const PayoutDialog = ({ label, ...props }: PayoutFormProps & { label: string }) => (
  <Popup label={label} title="New payout" variant={props.allocationId ? "outline" : "default"}>
    {(close) => <PayoutForm {...props} close={close} />}
  </Popup>
);

type PayValues = { paid_on: string; method: string };

function PayForm({ id, today, close }: { id: string; today: string; close: () => void }) {
  const { run, busy, alert } = useSubmit(close);
  const { register, control, handleSubmit } = useForm<PayValues>({ defaultValues: { paid_on: today, method: "Mobile money" } });
  return (
    <form className="grid gap-3" onSubmit={(e) => void handleSubmit((v) => run(() => setPayout(id, { status: "paid", ...v })))(e)}>
      <FieldShell id="paid_on" label="Paid on">
        <Input id="paid_on" type="date" required {...register("paid_on")} />
      </FieldShell>
      <Choice control={control} name="method" label="Paid by" options={METHODS.map((m) => ({ value: m, label: m }))} />
      <p className="text-sm text-muted-foreground">This records an expense in Finance.</p>
      {alert}
      <Button type="submit" disabled={busy}>Mark paid</Button>
    </form>
  );
}

export function PayoutRowActions({ id, status, today }: { id: string; status: "pending" | "paid"; today: string }) {
  const [problem, setProblem] = useState<string>();
  const [confirming, setConfirming] = useState(false);
  const run = async (action: () => Promise<Result>) => {
    const result = await action();
    setProblem(result.error);
    setConfirming(false);
  };
  return (
    <span className="inline-flex flex-wrap items-center justify-end gap-1">
      {status === "pending" ? (
        <>
          <Popup label="Pay" title="Record this payment">{(close) => <PayForm id={id} today={today} close={close} />}</Popup>
          {confirming ? (
            <Button size="sm" variant="destructive" onClick={() => void run(() => deletePayout(id))}>Confirm delete</Button>
          ) : (
            <Button size="sm" variant="ghost" onClick={() => setConfirming(true)}>Delete</Button>
          )}
        </>
      ) : confirming ? (
        <Button size="sm" variant="destructive" onClick={() => void run(() => setPayout(id, { status: "pending" }))}>Confirm: remove expense</Button>
      ) : (
        <Button size="sm" variant="ghost" onClick={() => setConfirming(true)}>Mark unpaid</Button>
      )}
      {problem ? <span role="alert" className="text-xs text-destructive">{problem}</span> : null}
    </span>
  );
}
