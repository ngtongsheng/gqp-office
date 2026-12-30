import { Pencil } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import type { DataTableColumn } from "@/components/app/data-table";
import { StatusBadge } from "@/components/app/status-badge";
import { Button } from "@/components/ui/button";
import { ageingTone } from "@/lib/domain/collection";
import { isFinalStage, MOF_STAGE_TONE } from "@/lib/domain/mof-stages";
import { SITE_STAGE_LABEL, siteStagePercent } from "@/lib/domain/site-stage";
import { formatDate, formatDayMonth } from "@/lib/format/date";
import { formatRm } from "@/lib/format/money";
import { cn } from "@/lib/utils";
import { isLowMargin } from "./low-margin";
import { JobScopeLabel, MofStageLabel } from "./schemas";
import { StageSelect } from "./stage-select";
import { paymentCheckedText, type SummaryRow } from "./summary/summary-data";

/** Small, wrapping text so the whole line fits a laptop screen. */
const CELL = "px-1.5 text-xs whitespace-normal align-top";
/** Amounts stay on one line. */
const AMOUNTS = "px-1.5 text-xs align-top";

export const percent = (value: number | null) =>
  value === null ? "–" : `${value.toFixed(1)}%`;

/** Related details share a column; cost and margin only for a person who may see them. */
export function registerColumns({
  seesCost,
  seesMargin,
  seesPayments,
  canEdit,
  paymentsButton,
}: {
  seesCost: boolean;
  seesMargin: boolean;
  /** Others get no payments back from the database, which would read as "nothing received". */
  seesPayments: boolean;
  canEdit: boolean;
  /** Opens the order's invoices and payments. */
  paymentsButton: (row: SummaryRow) => ReactNode;
}): DataTableColumn<SummaryRow>[] {
  return [
    {
      key: "mofNo",
      header: "MOF no. / Date",
      className: CELL,
      cell: (row) => (
        <div className="flex flex-col">
          <Link
            href={`/mofs/${row.id}`}
            className="font-mono font-medium hover:underline"
          >
            {row.mofNo}
          </Link>
          <span className="text-muted-foreground">
            {formatDayMonth(row.loaDate)}
          </span>
        </div>
      ),
    },
    {
      key: "people",
      header: "Salesperson",
      className: CELL,
      cell: (row) => row.people,
    },
    {
      key: "project",
      header: "Company / project",
      className: CELL,
      cell: (row) => (
        <div className="flex min-w-24 flex-col">
          <span className="font-medium">{row.companyName}</span>
          <span className="text-muted-foreground">{row.projectName}</span>
        </div>
      ),
    },
    {
      key: "scope",
      header: "Scope · product",
      className: CELL,
      cell: (row) => (
        <div className="flex flex-col">
          <span>{JobScopeLabel[row.scope]}</span>
          <span className="text-muted-foreground">{row.products || "–"}</span>
          <span className="text-muted-foreground">
            {[row.stock, row.poTracked ? "PO tracked" : ""]
              .filter(Boolean)
              .join(" · ")}
          </span>
        </div>
      ),
    },
    {
      key: "invoice",
      header: seesPayments ? "Invoice / received" : "Invoice",
      className: AMOUNTS,
      cell: (row) => (
        <div className="flex min-w-28 flex-col items-start gap-0.5">
          <span className="font-mono font-medium whitespace-nowrap">
            {formatRm(row.invoice)}
          </span>
          {seesPayments && (
            <>
              <span>{row.receivedPct ?? 0}%</span>
              <span className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
                <span
                  className="block h-full bg-primary"
                  style={{ width: `${Math.min(100, row.receivedPct ?? 0)}%` }}
                />
              </span>
              <span className="text-muted-foreground">
                Received {formatRm(row.received)}
              </span>
              {row.balance > 0 && (
                <span className="font-medium text-bad">
                  Outstanding {formatRm(row.balance)}
                </span>
              )}
              {row.daysOutstanding !== null && (
                <StatusBadge tone={ageingTone(row.daysOutstanding)}>
                  {row.daysOutstanding} days
                </StatusBadge>
              )}
              {paymentsButton(row)}
            </>
          )}
        </div>
      ),
    },
    ...(seesCost
      ? [
          {
            key: "margin",
            header: seesMargin ? "Cost / margin" : "Cost",
            className: AMOUNTS,
            numeric: true,
            cell: (row: SummaryRow) => (
              <div className="flex flex-col items-end">
                <span className="text-bad">
                  Cost {row.cost === null ? "–" : formatRm(row.cost)}
                </span>
                {seesMargin && (
                  <>
                    <span
                      className={cn(
                        "font-medium",
                        isLowMargin(row.margin?.marginPct) && "text-bad",
                      )}
                    >
                      <Signed amount={row.margin?.margin ?? null} />
                    </span>
                    <span
                      className={cn(
                        isLowMargin(row.margin?.marginPct) && "text-bad",
                      )}
                    >
                      {percent(row.margin?.marginPct ?? null)}
                    </span>
                  </>
                )}
              </div>
            ),
          },
        ]
      : []),
    {
      key: "stage",
      header: "Project stage",
      className: CELL,
      cell: (row) => (
        <div className="flex w-32 flex-col gap-1">
          {canEdit && !isFinalStage(row.stage) ? (
            <StageSelect mofId={row.id} stage={row.stage} />
          ) : (
            <span>
              <StatusBadge tone={MOF_STAGE_TONE[row.stage]}>
                {MofStageLabel[row.stage]}
              </StatusBadge>
            </span>
          )}
          {row.missingSupplierPo && (
            <span>
              <StatusBadge tone="warn">No supplier PO</StatusBadge>
            </span>
          )}
          {row.ticks < 3 && !isFinalStage(row.stage) && (
            <span>
              <StatusBadge tone="warn">{row.ticks}/3 checks</StatusBadge>
            </span>
          )}
          {row.latestUpdate && (
            <span className="text-xs text-muted-foreground">
              {row.latestUpdate}
            </span>
          )}
          <span>
            {siteStagePercent(row.siteStage)}% ·{" "}
            {SITE_STAGE_LABEL[row.siteStage]}
          </span>
          <span className="text-muted-foreground">{row.delivery}</span>
          {row.deliveryDate && (
            <span className="whitespace-nowrap text-muted-foreground">
              Delivery {formatDate(row.deliveryDate)}
            </span>
          )}
          {row.dos > 0 && (
            <span
              className={
                row.dosPaymentChecked === row.dos
                  ? "text-muted-foreground"
                  : "text-bad"
              }
            >
              Payment checked: {paymentCheckedText(row)}
            </span>
          )}
        </div>
      ),
    },
    ...(canEdit
      ? [
          {
            key: "edit",
            header: "",
            className: "px-0.5 align-top",
            cell: (row: SummaryRow) => (
              <Button asChild variant="outline" size="icon-sm">
                <Link href={`/mofs/${row.id}`} aria-label="Edit">
                  <Pencil />
                </Link>
              </Button>
            ),
          },
        ]
      : []),
  ];
}

/** An amount that turns red when it is below zero. */
function Signed({ amount }: { amount: number | null }) {
  if (amount === null) return "–";
  return (
    <span className={amount < 0 ? "text-bad" : undefined}>
      {formatRm(amount)}
    </span>
  );
}
