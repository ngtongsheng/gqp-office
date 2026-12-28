import Link from "next/link";
import { DataTable } from "@/components/app/data-table";
import { EmptyState } from "@/components/app/empty-state";
import { StatusBadge } from "@/components/app/status-badge";
import { Button } from "@/components/ui/button";
import {
  DELIVERY_STATUS_TONE,
  JOB_STATUS_LABEL,
} from "@/lib/domain/delivery-status";
import { formatDate, formatDateTime } from "@/lib/format/date";
import type { Translate } from "@/lib/i18n/translate";
import { DoNumberingDialog } from "../installation/do-numbering-dialog";
import { JobScopeLabel } from "../mofs/schemas";
import type { CancelledDoNumber, DeliveryLogRow } from "./delivery-log-data";
import { DoEditButtons } from "./do-edit-buttons";
import type { DoEditing } from "./do-editing-data";
import { groupByMof } from "./group-by-mof";
import { PaymentCheck } from "./payment-check";

type DeliveryLogProps = {
  t: Translate;
  rows: DeliveryLogRow[];
  cancelled: CancelledDoNumber[];
  nextNo: string;
  today: string;
  canSchedule: boolean;
  canSetNextNo: boolean;
  canCheckPayment: boolean;
  /** What the Items and Edit buttons need; absent for people who cannot edit DOs. */
  editing?: DoEditing;
};

/** One line per DO on the Delivery orders page (demo: Delivery log, 14 columns). */
export function DeliveryLog({
  t,
  rows,
  cancelled,
  nextNo,
  today,
  canSchedule,
  canSetNextNo,
  canCheckPayment,
  editing,
}: DeliveryLogProps) {
  const notSigned = rows.filter(
    (row) => row.jobStatus === "done" && !row.signedReturned,
  ).length;

  return (
    <section className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <span className="font-mono text-sm tabular-nums text-muted-foreground">
          {rows.length} {t("DOs ·")} {notSigned}{" "}
          {t("delivered, not yet signed · next running no.")}{" "}
          <b className="text-foreground">{nextNo}</b>
        </span>
        <div className="ml-auto flex flex-wrap gap-2">
          {canSetNextNo && (
            <DoNumberingDialog nextNo={nextNo} triggerLabel="Change" />
          )}
          {canSchedule && (
            <Button asChild size="sm">
              <Link href={`/installation?add=${today}`}>
                {t("Schedule delivery")}
              </Link>
            </Button>
          )}
        </div>
      </div>
      <DataTable
        stickyHeader
        rows={groupByMof(rows)}
        groupBy={{
          key: (row) => row.mofId,
          header: (row) => (
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 whitespace-normal">
              <Link
                href={`/mofs/${row.mofId}`}
                className="font-mono font-medium hover:underline"
              >
                {row.mofNo}
              </Link>
              <span className="font-medium">{row.companyName}</span>
              <span className="text-muted-foreground">{row.projectName}</span>
              <span className="flex items-center gap-2 text-xs">
                {t("Payment checked")}
                <PaymentCheck
                  mofId={row.mofId}
                  mofNo={row.mofNo}
                  checked={row.paymentChecked}
                  canTick={canCheckPayment}
                />
              </span>
            </div>
          ),
        }}
        getRowKey={(row) => row.jobId}
        empty={
          <EmptyState
            title={t("No deliveries yet")}
            description={t("A delivery appears here once it is scheduled.")}
          />
        }
        // Related details share a column so the table fits a laptop screen.
        columns={[
          {
            key: "doNo",
            className: "px-2",
            header: t("DO no."),
            cell: (row) => (
              <div className="flex flex-col">
                {row.doNo ? (
                  <span className="font-mono font-medium">{row.doNo}</span>
                ) : (
                  <span className="text-muted-foreground">
                    {t("No DO no. yet")}
                  </span>
                )}
                <span className="text-xs text-muted-foreground">
                  DO {row.nth}
                </span>
              </div>
            ),
          },
          {
            key: "items",
            className: "px-2",
            header: t("Items and remarks"),
            cell: (row) => (
              <div className="flex min-w-24 flex-col whitespace-normal">
                <span>{row.items || "–"}</span>
                {row.remarks && (
                  <span className="text-xs text-muted-foreground">
                    {row.remarks}
                  </span>
                )}
              </div>
            ),
          },
          {
            key: "doDate",
            className: "px-2",
            header: t("DO date"),
            numeric: true,
            cell: (row) => (
              <div className="flex flex-col items-end gap-1">
                <span>{formatDate(row.doDate)}</span>
                {row.jobStatus !== "done" && (
                  <StatusBadge tone="info">
                    {t(JOB_STATUS_LABEL[row.jobStatus])}
                  </StatusBadge>
                )}
                <StatusBadge tone={DELIVERY_STATUS_TONE[row.delivery.state]}>
                  {t(row.delivery.label)}
                </StatusBadge>
              </div>
            ),
          },
          {
            key: "transporter",
            className: "px-2",
            header: t("Transporter"),
            cell: (row) => (
              <div className="flex max-w-32 flex-col items-start gap-1 whitespace-normal">
                <span>{row.transporter || "–"}</span>
                <span className="text-xs text-muted-foreground">
                  {JobScopeLabel[row.scope]}
                </span>
                <StatusBadge tone={row.isFinal ? "good" : "warn"}>
                  {row.isFinal ? t("Full / final") : t("Partial")}
                </StatusBadge>
                <span className="text-xs text-muted-foreground">
                  {t("DO passed to supplier")}:{" "}
                  {row.passedToSupplier ? t("Yes") : t("No")}
                </span>
                {row.jobStatus === "done" && !row.signedReturned ? (
                  <StatusBadge tone="bad">
                    {t("DO signed & returned")}: {t("No")}
                  </StatusBadge>
                ) : (
                  <span className="text-xs text-muted-foreground">
                    {t("DO signed & returned")}:{" "}
                    {row.signedReturned ? t("Yes") : "–"}
                  </span>
                )}
              </div>
            ),
          },
          {
            key: "print",
            className: "px-2",
            header: "",
            cell: (row) => (
              <div className="flex flex-col items-stretch gap-1">
                {row.doNo && (
                  <Button asChild size="sm" variant="outline">
                    <Link href={`/installation/do/${row.jobId}`}>
                      {t("Print DO")}
                    </Link>
                  </Button>
                )}
                {editing && (
                  <DoEditButtons editing={editing} jobId={row.jobId} />
                )}
              </div>
            ),
          },
        ]}
      />
      {cancelled.length > 0 && (
        <p className="text-sm text-muted-foreground">
          <b className="text-foreground">{t("Cancelled DO numbers")}</b>{" "}
          {t("(never reused):")}{" "}
          {cancelled
            .map(
              (number) =>
                `${number.doNo} (${formatDateTime(number.cancelledOn)}${number.cancelledBy ? `, ${number.cancelledBy}` : ""})`,
            )
            .join(" · ")}
        </p>
      )}
      <p className="text-sm text-muted-foreground">
        {t(
          "Payment status is checked before delivery: no delivery without payment unless pre-approval is signed by VL.",
        )}
      </p>
      <p className="text-sm text-muted-foreground">
        {t(
          "One line per DO. Each delivery gets the next running number when you tick Issue DO no. now; it is shown in full as the MOF no. and the running no. Mark each DO Partial or Full / final: Project delivered? turns to Fully delivered once a final DO is delivered. Cancelling a DO that has a number postpones the delivery and the number is never used again.",
        )}
      </p>
    </section>
  );
}
