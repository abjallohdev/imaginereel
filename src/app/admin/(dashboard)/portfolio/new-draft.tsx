"use client";

import { Plus } from "lucide-react";
import { staffOptions } from "@/components/admin/tables/showcase-tables";
import { RecordDialog } from "@/components/studio/record-dialog";
import { Button } from "@/components/ui/button";
import type { Option } from "@/lib/studio/entities";

export function NewDraft({ projects }: { projects: Option[] }) {
  return (
    <RecordDialog name="portfolio" options={staffOptions(projects)} hide={["featured"]} trigger={<Button />}>
      <Plus />
      New piece
    </RecordDialog>
  );
}
