"use client";

import { useCan } from "@/components/admin/permissions-provider";
import { useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { Trash2 } from "lucide-react";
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
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { deleteLead, updateLead } from "@/lib/admin/actions";
import { STATUSES } from "@/lib/admin/leads";
import { leadUpdateSchema, type LeadUpdate } from "@/lib/admin/schemas";

const OPTIONS = STATUSES.map((s) => ({ value: s, label: s[0].toUpperCase() + s.slice(1) }));

export function LeadEditor({ id, name, initial }: { id: string; name: string; initial: LeadUpdate }) {
  const can = useCan();
  const [message, setMessage] = useState<{ text: string; failed: boolean }>();
  const [confirming, setConfirming] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const {
    control,
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LeadUpdate>({ resolver: zodResolver(leadUpdateSchema), defaultValues: initial });

  async function remove() {
    setDeleting(true);
    const result = await deleteLead(id);
    if (result?.error) {
      setMessage({ text: result.error, failed: true });
      setConfirming(false);
      setDeleting(false);
    }
  }

  return (
    <form
      onSubmit={(e) =>
        void handleSubmit(async (values) => {
          setMessage(undefined);
          const result = await updateLead(id, values);
          setMessage(
            result.error ? { text: result.error, failed: true } : { text: "Saved.", failed: false },
          );
        })(e)
      }
    >
      <Card>
        <CardHeader>
          <CardTitle>Follow-up</CardTitle>
          <CardDescription>Only the team sees this</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-3">
          <Label htmlFor="status">Status</Label>
          <Controller
            control={control}
            name="status"
            render={({ field }) => (
              <Select items={OPTIONS} value={field.value} onValueChange={field.onChange}>
                <SelectTrigger id="status" className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {OPTIONS.map((o) => (
                    <SelectItem key={o.value} value={o.value}>
                      {o.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
          />
          <Label htmlFor="notes">Private notes</Label>
          <Textarea id="notes" rows={6} placeholder="Called, left a message…" {...register("notes")} />
          {errors.notes ? <p className="text-sm text-destructive">{errors.notes.message}</p> : null}
          <Button type="submit" disabled={isSubmitting}>
            {isSubmitting ? "Saving…" : "Save changes"}
          </Button>
          {message ? (
            <p role="status" className={`text-sm ${message.failed ? "text-destructive" : "text-emerald-700 dark:text-emerald-400"}`}>
              {message.text}
            </p>
          ) : null}
        </CardContent>
        {can("admin") ? (
        <CardFooter className="justify-end">
          <AlertDialog open={confirming} onOpenChange={setConfirming}>
            <AlertDialogTrigger render={<Button type="button" variant="destructive" size="sm" />}>
              <Trash2 />
              Delete record
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>Delete this record?</AlertDialogTitle>
                <AlertDialogDescription>
                  The enquiry from {name} will be permanently removed. This cannot be undone.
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
        </CardFooter>
        ) : null}
      </Card>
    </form>
  );
}
