import { DoLinesDialog } from "../installation/do-lines-dialog";
import { JobDialog } from "../installation/job-form";
import { DeliveryDetailsDialog } from "./delivery-details-dialog";
import type { DoEditing } from "./do-editing-data";

/** The DO items and Edit buttons, the same ones as on the MOF page, for one DO of the log. */
export function DoEditButtons({
  editing,
  jobId,
}: {
  editing: DoEditing;
  jobId: string;
}) {
  const pieces = editing.byJob.get(jobId);
  if (!pieces) return null;

  return (
    <>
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
          missingChecks={pieces.missingChecks}
          canCorrectDoNo={editing.canCorrectDoNo}
        />
      )}
    </>
  );
}
