"use client";

import { useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { Check, Copy, KeyRound, MoreHorizontal, ShieldCheck, Trash2, User, UserPlus } from "lucide-react";
import { Controller, useForm } from "react-hook-form";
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
import { Dialog, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { addMember, changeRole, removeMember, resetPassword } from "@/lib/admin/team-actions";
import { memberSchema, type MemberValues } from "@/lib/admin/team-schemas";

const ROLE_OPTIONS = [
  { value: "staff", label: "Staff: day-to-day work, no money" },
  { value: "admin", label: "Admin: everything" },
];

/** Shown once. It is not stored anywhere we can read it back from. */
function OneTimePassword({ email, password }: { email: string; password: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="grid gap-3">
      <p className="text-sm">
        Give this temporary password to <b className="break-all">{email}</b> privately. It won’t be shown again.
        Ask them to change it after signing in (account menu → Change password).
      </p>
      <div className="flex items-center gap-2">
        <code data-testid="temp-password" className="flex-1 rounded-lg border bg-muted px-3 py-2 text-base break-all">
          {password}
        </code>
        <Button
          type="button"
          variant="outline"
          size="icon"
          aria-label="Copy password"
          onClick={() => void navigator.clipboard.writeText(password).then(() => setCopied(true), () => {})}
        >
          {copied ? <Check /> : <Copy />}
        </Button>
      </div>
    </div>
  );
}

function AddForm() {
  const [problem, setProblem] = useState<string>();
  const [created, setCreated] = useState<{ email: string; password: string }>();
  const {
    register,
    control,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<MemberValues>({
    resolver: zodResolver(memberSchema),
    defaultValues: { name: "", email: "", role: "staff" },
  });

  if (created) return <OneTimePassword {...created} />;

  return (
    <form
      noValidate
      className="grid gap-3"
      onSubmit={(e) =>
        void handleSubmit(async (values) => {
          setProblem(undefined);
          const result = await addMember(values);
          if (result.error || !result.password) return setProblem(result.error);
          setCreated({ email: values.email, password: result.password });
        })(e)
      }
    >
      <div className="grid gap-1.5">
        <Label htmlFor="member-name">Name</Label>
        <Input id="member-name" autoComplete="off" {...register("name")} />
        {errors.name ? <p className="text-xs text-destructive">{errors.name.message}</p> : null}
      </div>
      <div className="grid gap-1.5">
        <Label htmlFor="member-email">Email</Label>
        <Input id="member-email" type="email" autoComplete="off" {...register("email")} />
        {errors.email ? <p className="text-xs text-destructive">{errors.email.message}</p> : null}
      </div>
      <div className="grid gap-1.5">
        <Label htmlFor="member-role">Role</Label>
        <Controller
          control={control}
          name="role"
          render={({ field }) => (
            <Select items={ROLE_OPTIONS} value={field.value} onValueChange={field.onChange}>
              <SelectTrigger id="member-role" className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {ROLE_OPTIONS.map((o) => (
                  <SelectItem key={o.value} value={o.value}>
                    {o.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
        />
      </div>
      {problem ? (
        <p role="alert" className="text-sm text-destructive">
          {problem}
        </p>
      ) : null}
      <Button type="submit" disabled={isSubmitting}>
        {isSubmitting ? "Creating…" : "Create account"}
      </Button>
    </form>
  );
}

export function AddMember() {
  const [open, setOpen] = useState(false);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={<Button />}>
        <UserPlus />
        Add person
      </DialogTrigger>
      <DialogContent>
        <DialogTitle>Add a person</DialogTitle>
        <DialogDescription className="sr-only">Create a dashboard account</DialogDescription>
        {open ? <AddForm /> : null}
      </DialogContent>
    </Dialog>
  );
}

type Pending = "role" | "reset" | "remove" | null;

export function MemberMenu({ id, email, role }: { id: string; email: string; role: "admin" | "staff" }) {
  const [pending, setPending] = useState<Pending>(null);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string>();
  const [password, setPassword] = useState<string>();
  const next = role === "admin" ? "staff" : "admin";

  const COPY = {
    role: {
      title: next === "admin" ? "Make them an admin?" : "Change them to staff?",
      body:
        next === "admin"
          ? `${email} will see money and enquiries, and can manage the website and other people.`
          : `${email} will lose access to money, enquiries, website content and staff.`,
      confirm: next === "admin" ? "Make admin" : "Make staff",
    },
    reset: { title: "Reset their password?", body: `The current password for ${email} stops working.`, confirm: "Reset password" },
    remove: { title: "Remove this person?", body: `The account for ${email} is permanently deleted. Their past work stays.`, confirm: "Remove permanently" },
  } as const;

  const ask = (what: Exclude<Pending, null>) => {
    setProblem(undefined);
    setPending(what);
  };

  async function run() {
    setBusy(true);
    setProblem(undefined);
    const result =
      pending === "role" ? await changeRole(id, next) : pending === "reset" ? await resetPassword(id) : await removeMember(id);
    setBusy(false);
    if (result.error) return setProblem(result.error);
    if (result.password) setPassword(result.password);
    setPending(null);
  }

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger render={<Button variant="ghost" size="icon-sm" aria-label={`Manage ${email}`} />}>
          <MoreHorizontal />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="min-w-44">
          <DropdownMenuItem onClick={() => ask("role")}>
            {next === "admin" ? <ShieldCheck /> : <User />}
            Make {next}
          </DropdownMenuItem>
          <DropdownMenuItem onClick={() => ask("reset")}>
            <KeyRound />
            Reset password
          </DropdownMenuItem>
          <DropdownMenuItem variant="destructive" onClick={() => ask("remove")}>
            <Trash2 />
            Remove
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      <AlertDialog open={pending !== null} onOpenChange={(open) => !open && setPending(null)}>
        <AlertDialogContent>
          {pending ? (
            <>
              <AlertDialogHeader>
                <AlertDialogTitle>{COPY[pending].title}</AlertDialogTitle>
                <AlertDialogDescription>{COPY[pending].body}</AlertDialogDescription>
              </AlertDialogHeader>
              {problem ? <p className="text-sm text-destructive">{problem}</p> : null}
              <AlertDialogFooter>
                <AlertDialogCancel>Cancel</AlertDialogCancel>
                <Button type="button" variant={pending === "remove" ? "destructive" : "default"} disabled={busy} onClick={() => void run()}>
                  {COPY[pending].confirm}
                </Button>
              </AlertDialogFooter>
            </>
          ) : null}
        </AlertDialogContent>
      </AlertDialog>

      <Dialog open={Boolean(password)} onOpenChange={(open) => !open && setPassword(undefined)}>
        <DialogContent>
          <DialogTitle>New temporary password</DialogTitle>
          <DialogDescription className="sr-only">Shown once</DialogDescription>
          {password ? <OneTimePassword email={email} password={password} /> : null}
        </DialogContent>
      </Dialog>
    </>
  );
}
