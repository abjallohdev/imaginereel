import { Pencil } from "lucide-react";
import { Tag } from "@/components/studio/bits";
import { RecordDialog } from "@/components/studio/record-dialog";
import { Button } from "@/components/ui/button";
import { dayMonth } from "@/lib/studio/dates";
import type { Option } from "@/lib/studio/entities";
import type { Task } from "@/lib/studio/types";

export function TaskRow({ task, owner, today, crew, canDelete }: { task: Task; owner: string | null; today: string; crew: Option[]; canDelete: boolean }) {
  const done = task.status === "done";
  const late = !done && Boolean(task.due_date && task.due_date < today);
  return (
    <div className="flex flex-wrap items-center gap-2 py-2.5">
      <div className="min-w-0 flex-1">
        <p className={`font-medium break-words ${done ? "text-muted-foreground line-through" : ""}`}>{task.title}</p>
        <p className={`text-xs ${late ? "text-destructive" : "text-muted-foreground"}`}>
          {[owner ?? "No owner", task.due_date ? `${late ? "Overdue: " : "Due "}${dayMonth(task.due_date)}` : null].filter(Boolean).join(" · ")}
        </p>
      </div>
      <Tag value={task.status} />
      <RecordDialog
        name="task"
        record={task}
        options={{ crew_id: crew }}
        canDelete={canDelete}
        trigger={<Button size="icon-sm" variant="ghost" aria-label={`Edit ${task.title}`} />}
      >
        <Pencil />
      </RecordDialog>
    </div>
  );
}
