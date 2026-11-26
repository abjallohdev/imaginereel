import Link from "next/link";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import type { Option, Values } from "@/lib/studio/entities";
import { agreementStanding, typeLabel, type Agreement } from "@/lib/studio/legal";
import { AgreementFile } from "./agreement-file";
import { Empty, Tag } from "./bits";
import { RecordDialog } from "./record-dialog";

/** The contracts and releases of one project or client: what is signed, what is missing. */
export function PaperworkCard({
  rows,
  today,
  options,
  preset,
}: {
  rows: Agreement[];
  today: string;
  options: Record<string, Option[]>;
  preset: Values;
}) {
  const unsigned = rows.filter((a) => a.status !== "signed" && a.status !== "cancelled").length;
  return (
    <Card>
      <CardHeader>
        <CardTitle>Contracts and releases</CardTitle>
        <CardDescription className={unsigned ? "text-destructive" : ""}>
          {rows.length === 0 ? "Nothing listed yet" : unsigned ? `${unsigned} not signed` : "All signed"}
        </CardDescription>
        <CardAction>
          <RecordDialog name="agreement" preset={preset} options={options} trigger={<Button size="sm" variant="outline" />}>
            <Plus />
            Add
          </RecordDialog>
        </CardAction>
      </CardHeader>
      <CardContent className="divide-y">
        {rows.length === 0 ? <Empty>List what this job needs, as “Needed”, before shooting.</Empty> : null}
        {rows.map((a) => (
          <div key={a.id} className="flex flex-wrap items-center gap-2 py-2.5">
            <div className="min-w-0 flex-1">
              <p className="font-medium break-words">{a.title}</p>
              <p className="text-xs text-muted-foreground">{typeLabel(a.type)}</p>
            </div>
            <Tag value={agreementStanding(a, today)} />
            <AgreementFile id={a.id} title={a.title} hasFile={Boolean(a.file_path)} />
          </div>
        ))}
        {rows.length ? (
          <p className="pt-3">
            <Link href="/admin/legal" className="text-sm font-medium underline underline-offset-4">
              Edit in Contracts & releases
            </Link>
          </p>
        ) : null}
      </CardContent>
    </Card>
  );
}
