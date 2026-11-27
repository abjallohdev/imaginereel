"use client";

import { useCan } from "@/components/admin/permissions-provider";
import { useState } from "react";
import { Undo2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { returnItem } from "@/lib/studio/actions";

export function CheckIn({ loanId, item, size = "sm" }: { loanId: string; item: string; size?: "sm" | "default" }) {
  const can = useCan();
  const [open, setOpen] = useState(false);
  const [note, setNote] = useState("");
  const [damaged, setDamaged] = useState(false);
  const [repair, setRepair] = useState("");
  const [problem, setProblem] = useState<string>();
  const [busy, setBusy] = useState(false);

  async function submit() {
    if (damaged && !repair.trim()) return setProblem("Say what needs fixing.");
    setBusy(true);
    const result = await returnItem(loanId, note, damaged ? repair : "");
    setBusy(false);
    if (result.error) return setProblem(result.error);
    setOpen(false);
  }

  if (!can("equipment")) return null;

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={<Button size={size} variant="outline" aria-label={`Check in ${item}`} />}>
        <Undo2 />
        Check in
      </DialogTrigger>
      <DialogContent>
        <DialogTitle>Check in {item}</DialogTitle>
        <DialogDescription className="sr-only">Record that the item is back</DialogDescription>
        <div className="grid gap-3">
          <div className="grid gap-1.5">
            <Label htmlFor="return-note">Condition on return (optional)</Label>
            <Input id="return-note" value={note} maxLength={500} onChange={(e) => setNote(e.target.value)} />
          </div>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={damaged} onChange={(e) => setDamaged(e.target.checked)} />
            It needs repair
          </label>
          {damaged ? (
            <div className="grid gap-1.5">
              <Label htmlFor="repair">What needs fixing</Label>
              <Textarea id="repair" rows={3} value={repair} maxLength={500} onChange={(e) => setRepair(e.target.value)} />
            </div>
          ) : null}
          {problem ? (
            <p role="alert" className="text-sm text-destructive">
              {problem}
            </p>
          ) : null}
          <Button type="button" disabled={busy} onClick={() => void submit()}>
            Confirm return
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
