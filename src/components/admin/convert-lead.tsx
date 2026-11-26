"use client";

import Link from "next/link";
import { useState } from "react";
import { UserPlus } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { convertLead } from "@/lib/admin/actions";

export function ConvertLead({ id, clientId }: { id: string; clientId: string | null }) {
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string>();

  async function run(withProject: boolean) {
    setBusy(true);
    setProblem(undefined);
    const result = await convertLead(id, withProject);
    setBusy(false);
    if (result.error) setProblem(result.error);
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Client record</CardTitle>
        <CardDescription>
          {clientId ? "This enquiry is linked to a client." : "Keep them as a client, and track the work."}
        </CardDescription>
      </CardHeader>
      <CardContent className="grid gap-2">
        {clientId ? (
          <Link href={`/admin/clients/${clientId}`} className={buttonVariants({ variant: "outline" })}>
            Open client
          </Link>
        ) : (
          <>
            <Button type="button" disabled={busy} onClick={() => void run(true)}>
              <UserPlus />
              Add client and project
            </Button>
            <Button type="button" variant="outline" disabled={busy} onClick={() => void run(false)}>
              Add client only
            </Button>
          </>
        )}
        {problem ? (
          <p role="alert" className="text-sm text-destructive">
            {problem}
          </p>
        ) : null}
      </CardContent>
    </Card>
  );
}
