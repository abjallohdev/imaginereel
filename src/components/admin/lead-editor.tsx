"use client";

import { useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { deleteLead, updateLead } from "@/lib/admin/actions";
import { STATUSES } from "@/lib/admin/leads";
import { leadUpdateSchema, type LeadUpdate } from "@/lib/admin/schemas";

export function LeadEditor({ id, name, initial }: { id: string; name: string; initial: LeadUpdate }) {
  const [message, setMessage] = useState<{ text: string; failed: boolean }>();
  const [confirming, setConfirming] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const {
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
      className="a-form a-card"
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
      <Label htmlFor="status">Status</Label>
      <select id="status" className="a-select" {...register("status")}>
        {STATUSES.map((s) => (
          <option key={s} value={s}>
            {s}
          </option>
        ))}
      </select>
      <Label htmlFor="notes">Private notes</Label>
      <Textarea id="notes" rows={5} {...register("notes")} />
      {errors.notes ? <p className="a-error">{errors.notes.message}</p> : null}
      <div className="a-row">
        <Button type="submit" disabled={isSubmitting}>
          {isSubmitting ? "Saving…" : "Save"}
        </Button>
        <Button type="button" variant="destructive" onClick={() => setConfirming(true)}>
          Delete
        </Button>
      </div>
      {message ? (
        <p className={message.failed ? "a-error" : "a-ok"} role="status">
          {message.text}
        </p>
      ) : null}

      <Dialog open={confirming} onOpenChange={setConfirming}>
        <DialogContent>
          <DialogTitle>Delete this record?</DialogTitle>
          <DialogDescription>
            The enquiry from {name} will be permanently removed. This cannot be undone.
          </DialogDescription>
          <div className="a-row">
            <Button type="button" variant="outline" onClick={() => setConfirming(false)}>
              Keep it
            </Button>
            <Button type="button" variant="destructive" disabled={deleting} onClick={() => void remove()}>
              Delete permanently
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </form>
  );
}
