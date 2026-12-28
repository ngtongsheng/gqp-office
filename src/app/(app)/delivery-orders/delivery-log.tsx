import Link from "next/link";
import { DataTable } from "@/components/app/data-table";
import { EmptyState } from "@/components/app/empty-state";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { JOB_STATUS_LABEL } from "@/lib/domain/delivery-status";
import { formatDate, formatDateTime } from "@/lib/format/date";
import type { Translate } from "@/lib/i18n/translate";
import { DoNumberingDialog } from "../installation/do-numbering-dialog";
import { JobDialog } from "../installation/job-form";
import type { CancelledDoNumber, DeliveryLogRow } from "./delivery-log-data";
import { DoEditButtons } from "./do-edit-buttons";
import type { DoEditing } from "./do-editing-data";
import { groupByMof } from "./group-by-mof";
import { PaymentCheck } from "./payment-check";
import { searchDeliveries } from "./search-deliveries";

const CELL = "px-1.5 text-xs whitespace-normal align-middle";

type DeliveryLogProps = {
  t: Translate;
  rows: DeliveryLogRow[];
  /** What was typed in the search box. */
  query: string;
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
  query,
  cancelled,
  nextNo,
  today,
  canSchedule,
  canSetNextNo,
  canCheckPayment,
  editing,
}: DeliveryLogProps) {
  // Numbered before the search, so DO 2 stays DO 2 when it is the only one found.
  const shown = searchDeliveries(groupByMof(rows), query);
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
      <form action="/delivery-orders" className="flex gap-2">
        <Input
          type="search"
          name="q"
          defaultValue={query}
          className="max-w-sm"
          aria-label={t("Search deliveries")}
          placeholder={t("DO no., MOF, company or project")}
        />
        <Button type="submit" variant="outline">
          {t("Search")}
        </Button>
      </form>
      <DataTable
        stickyHeader
        rows={shown}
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
              {editing?.canSchedule && editing.byJob.get(row.jobId) && (
                <JobDialog
                  addDelivery
                  mofId={row.mofId}
                  mofNo={row.mofNo}
                  team={editing.team}
                  people={editing.people}
                  defaultInstaller={
                    editing.byJob.get(row.jobId)?.defaultInstaller ?? ""
                  }
                  defaultDate={today}
                />
              )}
            </div>
          ),
        }}
        getRowKey={(row) => row.jobId}
        empty={
          <EmptyState
            title={t(query ? "No delivery found" : "No deliveries yet")}
            description={t(
              query
                ? "Try another DO no., MOF, company or project."
                : "A delivery appears here once it is scheduled.",
            )}
          />
        }
        // One line per DO, like the company's spreadsheet.
        columns={[
          {
            key: "doNo",
            className: CELL,
            header: t("DO no."),
            cell: (row) => (
              <div className="flex flex-col whitespace-nowrap">
                {row.doNo ? (
                  <span className="font-mono font-medium">{row.doNo}</span>
                ) : (
                  <span className="text-muted-foreground">
                    {t("No DO no. yet")}
                  </span>
                )}
                <span className="text-muted-foreground">DO {row.nth}</span>
              </div>
            ),
          },
          {
            key: "doDate",
            className: CELL,
            header: t("DO date"),
            cell: (row) => (
              <div className="flex flex-col items-start whitespace-nowrap">
                <span className="font-mono tabular-nums">
                  {formatDate(row.doDate)}
                </span>
                <span className="text-muted-foreground">
                  {t(
                    row.jobStatus === "done"
                      ? row.delivery.label
                      : JOB_STATUS_LABEL[row.jobStatus],
                  )}
                </span>
              </div>
            ),
          },
          {
            key: "transporter",
            className: `${CELL} w-full`,
            header: t("Transporter"),
            cell: (row) => (
              <div className="flex flex-col items-start">
                <span>{row.transporter || "–"}</span>
                <span className="text-muted-foreground">
                  {row.isFinal ? t("Full / final") : t("Partial")}
                </span>
                {row.jobStatus === "done" && !row.signedReturned && (
                  <span className="text-bad">{t("Not signed")}</span>
                )}
              </div>
            ),
          },
          {
            key: "payment",
            className: `${CELL} text-center`,
            header: t("Payment checked / approved"),
            cell: (row) => (
              <PaymentCheck
                jobId={row.jobId}
                name={row.doNo || `${row.mofNo} DO ${row.nth}`}
                checked={row.paymentChecked}
                canTick={canCheckPayment}
              />
            ),
          },
          {
            key: "actions",
            className: CELL,
            header: "",
            cell: (row) => (
              <div className="flex justify-end gap-1">
                {row.doNo && (
                  <Button asChild size="sm" variant="outline">
                    <Link href={`/installation/do/${row.jobId}`}>
                      {t("Print DO")}
                    </Link>
                  </Button>
                )}
                {editing && (
                  <DoEditButtons
                    editing={editing}
                    jobId={row.jobId}
                    name={row.doNo || `${row.mofNo} DO ${row.nth}`}
                  />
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
