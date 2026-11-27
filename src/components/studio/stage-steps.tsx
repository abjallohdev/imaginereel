"use client";

import { useCan } from "@/components/admin/permissions-provider";
import { useEffect, useRef, useState, useTransition } from "react";
import { ArrowRight, Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import { moveProject } from "@/lib/studio/actions";
import { STAGES, stageRank, type Stage } from "@/lib/studio/pipeline";

/** Where the job is on its way from enquiry to payment, with one press to move it on. */
export function StageSteps({ id, stage }: { id: string; stage: Stage }) {
  const can = useCan();
  const [pending, startTransition] = useTransition();
  const [problem, setProblem] = useState<string>();
  const path = STAGES.filter((s) => s.value !== "lost");
  const lost = stage === "lost";
  const at = lost ? -1 : stageRank(stage);
  const next = lost ? undefined : path[at + 1];

  // On a narrow screen the row scrolls: bring the current stage into it.
  const row = useRef<HTMLOListElement>(null);
  useEffect(() => {
    const list = row.current;
    const current = list?.querySelector<HTMLElement>('[aria-current="step"]');
    if (list && current) list.scrollLeft = current.offsetLeft - (list.clientWidth - current.offsetWidth) / 2;
  }, [stage]);

  return (
    <div className="grid min-w-0 gap-3">
      <ol ref={row} className="relative flex gap-1.5 overflow-x-auto pb-1" aria-label="Project stages">
        {path.map((s, i) => (
          <li
            key={s.value}
            aria-current={i === at ? "step" : undefined}
            className={`flex min-w-24 flex-1 flex-col gap-1.5 text-xs ${i === at ? "font-medium" : "text-muted-foreground"}`}
          >
            <span className={`h-1.5 rounded-full ${i <= at ? "bg-(--gold)" : "bg-muted"}`} />
            <span className="flex items-center gap-1 whitespace-nowrap">
              {i < at ? <Check className="size-3" aria-label="Done:" /> : null}
              {s.label}
            </span>
          </li>
        ))}
      </ol>
      <div className="flex flex-wrap items-center gap-3 text-sm">
        {lost ? <p className="text-muted-foreground">This job was lost. Edit the project to reopen it.</p> : null}
        {next && can("projects") ? (
          <Button
            size="sm"
            variant="outline"
            disabled={pending}
            onClick={() =>
              startTransition(async () => {
                setProblem(undefined);
                const result = await moveProject(id, next.value);
                if (result.error) setProblem(result.error);
              })
            }
          >
            Move to {next.label}
            <ArrowRight />
          </Button>
        ) : null}
        {problem ? (
          <p role="alert" className="text-destructive">
            {problem}
          </p>
        ) : null}
      </div>
    </div>
  );
}
