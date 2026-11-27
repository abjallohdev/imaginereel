"use client";

import { useCan } from "@/components/admin/permissions-provider";
import Link from "next/link";
import { useOptimistic, useState, useTransition } from "react";
import { MoreHorizontal } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { moveProject } from "@/lib/studio/actions";
import { isStage, STAGES, type Stage } from "@/lib/studio/pipeline";

export type BoardCard = {
  id: string;
  name: string;
  client: string;
  reference: string | null;
  stage: Stage;
  onHold: boolean;
  due: string | null;
  late: boolean;
};

const DRAG = "application/x-project-id";

/**
 * The pipeline as columns. Drag a card to another stage, or use its menu (which also works by
 * keyboard and on phones, where dragging doesn't).
 */
export function Board({ cards }: { cards: BoardCard[] }) {
  const [shown, place] = useOptimistic(cards, (current, move: { id: string; stage: Stage }) =>
    current.map((c) => (c.id === move.id ? { ...c, stage: move.stage } : c)),
  );
  const [, startTransition] = useTransition();
  const can = useCan();
  const movable = can("projects");
  const [over, setOver] = useState<Stage | null>(null);
  const [problem, setProblem] = useState<string>();

  function move(id: string, stage: Stage) {
    if (shown.find((c) => c.id === id)?.stage === stage) return;
    setProblem(undefined);
    // The card jumps at once; if the server refuses, it goes back.
    startTransition(async () => {
      place({ id, stage });
      try {
        const result = await moveProject(id, stage);
        if (result.error) setProblem(result.error);
      } catch {
        setProblem("Couldn’t reach the server.");
      }
    });
  }

  return (
    <div className="grid min-w-0 gap-2">
      {problem ? (
        <p role="alert" className="text-sm text-destructive">
          {problem}
        </p>
      ) : null}
      <div className="flex gap-3 overflow-x-auto pb-3">
        {STAGES.map((stage) => {
          const column = shown.filter((c) => c.stage === stage.value);
          return (
            <section
              key={stage.value}
              aria-label={stage.label}
              data-stage={stage.value}
              onDragOver={(e) => {
                if (!e.dataTransfer.types.includes(DRAG)) return;
                e.preventDefault();
                setOver(stage.value);
              }}
              onDragLeave={(e) => !e.currentTarget.contains(e.relatedTarget as Node) && setOver(null)}
              onDrop={(e) => {
                e.preventDefault();
                setOver(null);
                const id = e.dataTransfer.getData(DRAG);
                if (id) move(id, stage.value);
              }}
              className={`flex w-60 shrink-0 flex-col gap-2 rounded-xl p-2 ${over === stage.value ? "bg-(--gold)/20" : "bg-muted/60"}`}
            >
              <h2 className="flex items-center justify-between px-1 text-sm font-medium">
                {stage.label}
                <Badge variant="outline">{column.length}</Badge>
              </h2>
              {column.map((card) => (
                <article
                  key={card.id}
                  draggable={movable}
                  onDragStart={(e) => {
                    e.dataTransfer.setData(DRAG, card.id);
                    e.dataTransfer.effectAllowed = "move";
                  }}
                  className={`grid gap-1 rounded-lg border bg-card p-3 text-sm shadow-xs ${movable ? "cursor-grab active:cursor-grabbing" : ""}`}
                >
                  <div className="flex items-start gap-1">
                    <Link href={`/admin/projects/${card.id}`} draggable={false} className="min-w-0 flex-1 font-medium break-words hover:underline">
                      {card.name}
                    </Link>
                    {movable ? (
                    <DropdownMenu>
                      <DropdownMenuTrigger render={<Button variant="ghost" size="icon-xs" aria-label={`Move ${card.name}`} />}>
                        <MoreHorizontal />
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end" className="min-w-40">
                        <DropdownMenuRadioGroup value={card.stage} onValueChange={(v) => isStage(v) && move(card.id, v)}>
                          {STAGES.map((s) => (
                            <DropdownMenuRadioItem key={s.value} value={s.value}>
                              {s.label}
                            </DropdownMenuRadioItem>
                          ))}
                        </DropdownMenuRadioGroup>
                      </DropdownMenuContent>
                    </DropdownMenu>
                    ) : null}
                  </div>
                  {card.client || card.reference ? (
                    <p className="truncate text-xs text-muted-foreground">{[card.reference, card.client].filter(Boolean).join(" · ")}</p>
                  ) : null}
                  <p className="flex flex-wrap items-center gap-2 text-xs">
                    {card.due ? <span className={card.late ? "text-destructive" : "text-muted-foreground"}>Due {card.due}</span> : null}
                    {card.onHold ? <Badge variant="secondary">On hold</Badge> : null}
                  </p>
                </article>
              ))}
              {column.length === 0 ? <p className="px-1 py-3 text-center text-xs text-muted-foreground">Nothing here</p> : null}
            </section>
          );
        })}
      </div>
    </div>
  );
}
