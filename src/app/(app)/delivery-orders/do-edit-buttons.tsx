"use client";

import { Pencil } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { useT } from "@/lib/i18n/language-context";
import { DoLinesDialog } from "../installation/do-lines-dialog";
import { JobDialog } from "../installation/job-form";
import { DeliveryDetailsDialog } from "./delivery-details-dialog";
import type { DoEditing } from "./do-editing-data";

/** One Edit button for a DO of the log: its items, delivery details and the delivery itself. */
export function DoEditButtons({
  editing,
  jobId,
  name,
}: {
  editing: DoEditing;
  jobId: string;
  /** The DO being edited, for the title. */
  name: string;
}) {
  const t = useT();
  const pieces = editing.byJob.get(jobId);
  if (!pieces) return null;

  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button size="sm" variant="outline">
          <Pencil data-icon="inline-start" />
          {t("Edit")}
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-sm">
        <DialogHeader>
          <DialogTitle>
            {t("Edit")} {name}
          </DialogTitle>
        </DialogHeader>
        <div className="flex flex-col items-stretch gap-2">
          <DoLinesDialog
            mofId={pieces.mofId}
            jobId={jobId}
            lines={pieces.lines}
            ordered={pieces.ordered}
            earlier={pieces.earlier}
          />
          <DeliveryDetailsDialog
            jobId={jobId}
            details={pieces.details}
            team={editing.team}
          />
          {editing.canSchedule && (
            <JobDialog
              mofId={pieces.mofId}
              mofNo={pieces.mofNo}
              job={pieces.job}
              team={editing.team}
              people={editing.people}
              defaultInstaller={pieces.defaultInstaller}
              canCorrectDoNo={editing.canCorrectDoNo}
            />
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
