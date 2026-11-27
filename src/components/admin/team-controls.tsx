"use client";

import { useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { Check, Copy, KeyRound, MoreHorizontal, ShieldCheck, Trash2, UserPlus } from "lucide-react";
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
import { isAdminRole, ROLE_DEFS, ROLES, roleLabel, type Role } from "@/lib/admin/permissions";
import { memberSchema, type MemberValues } from "@/lib/admin/team-schemas";

/** The roles this person may hand out. */
const roleOptions = (top: boolean) =>
  ROLES.filter((r) => top || !isAdminRole(r)).map((value) => ({ value, label: ROLE_DEFS[value].label }));

function RoleSelect({ id, value, top, onChange }: { id: string; value: Role; top: boolean; onChange: (role: Role) => void }) {
  const options = roleOptions(top);
  return (
    <>
      <Select items={options} value={value} onValueChange={(v) => v && onChange(v as Role)}>
        <SelectTrigger id={id} className="w-full">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {options.map((o) => (
            <SelectItem key={o.value} value={o.value}>
              {o.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      <p className="text-xs text-muted-foreground">{ROLE_DEFS[value].summary}</p>
    </>
  );
}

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

function AddForm({ top }: { top: boolean }) {
  const [problem, setProblem] = useState<string>();
  const [created, setCreated] = useState<{ email: string; password: string }>();
  const {
    register,
    control,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<MemberValues>({
    resolver: zodResolver(memberSchema),
    defaultValues: { name: "", email: "", role: "viewer" },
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
          render={({ field }) => <RoleSelect id="member-role" top={top} value={field.value} onChange={field.onChange} />}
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

export function AddMember({ top }: { top: boolean }) {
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
        {open ? <AddForm top={top} /> : null}
      </DialogContent>
    </Dialog>
  );
}

type Pending = "role" | "reset" | "remove" | null;

export function MemberMenu({ id, email, role, top }: { id: string; email: string; role: Role; top: boolean }) {
  const [pending, setPending] = useState<Pending>(null);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string>();
  const [password, setPassword] = useState<string>();
  const [next, setNext] = useState<Role>(role);

  const COPY = {
    role: { title: "Change their role", body: `What ${email} can see and do changes straight away.`, confirm: "Save role" },
    reset: { title: "Reset their password?", body: `The current password for ${email} stops working.`, confirm: "Reset password" },
    remove: { title: "Remove this person?", body: `The account for ${email} is permanently deleted. Their past work stays.`, confirm: "Remove permanently" },
  } as const;

  const ask = (what: Exclude<Pending, null>) => {
    setProblem(undefined);
    setNext(role);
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
            <ShieldCheck />
            Change role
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
              {pending === "role" ? (
                <div className="grid gap-1.5">
                  <Label htmlFor="change-role">Role (now {roleLabel(role)})</Label>
                  <RoleSelect id="change-role" top={top} value={next} onChange={setNext} />
                </div>
              ) : null}
              {problem ? <p className="text-sm text-destructive">{problem}</p> : null}
              <AlertDialogFooter>
                <AlertDialogCancel>Cancel</AlertDialogCancel>
                <Button type="button" variant={pending === "remove" ? "destructive" : "default"} disabled={busy || (pending === "role" && next === role)} onClick={() => void run()}>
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
