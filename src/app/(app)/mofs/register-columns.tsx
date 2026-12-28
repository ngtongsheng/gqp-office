import { Pencil } from "lucide-react";
import Link from "next/link";
import type { DataTableColumn } from "@/components/app/data-table";
import { StatusBadge } from "@/components/app/status-badge";
import { Button } from "@/components/ui/button";
import { ageingTone } from "@/lib/domain/collection";
import { isFinalStage, MOF_STAGE_TONE } from "@/lib/domain/mof-stages";
import { SITE_STAGE_LABEL, siteStagePercent } from "@/lib/domain/site-stage";
import { formatDate } from "@/lib/format/date";
import { formatRm } from "@/lib/format/money";
import { percent } from "./register-totals";
import { MofStageLabel } from "./schemas";
import { StageSelect } from "./stage-select";
import {
  paymentCheckedText,
  paymentStatus,
  type SummaryRow,
} from "./summary/summary-data";

/** Small, wrapping text so the whole line fits a laptop screen. */
const CELL = "px-2 text-xs whitespace-normal align-top";
/** Amounts stay on one line. */
const AMOUNTS = "px-2 text-xs align-top";

/** Related details share a column; cost and margin only for a person who may see them. */
export function registerColumns({
  seesCost,
  seesPayments,
  canEdit,
}: {
  seesCost: boolean;
  /** Others get no payments back from the database, which would read as "nothing received". */
  seesPayments: boolean;
  canEdit: boolean;
}): DataTableColumn<SummaryRow>[] {
  return [
    {
      key: "mofNo",
      header: "MOF",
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
            {formatDate(row.loaDate)}
          </span>
          <span>{row.people}</span>
        </div>
      ),
    },
    {
      key: "project",
      header: "Company / project",
      className: CELL,
      cell: (row) => (
        <div className="flex min-w-32 flex-col">
          <span className="font-medium">{row.companyName}</span>
          <span className="text-muted-foreground">{row.projectName}</span>
          <span className="mt-1">{row.products || "–"}</span>
        </div>
      ),
    },
    {
      key: "money",
      header: seesPayments ? "Invoice / received" : "Invoice",
      className: AMOUNTS,
      numeric: true,
      cell: (row) => (
        <div className="flex flex-col items-end gap-0.5">
          <span className="font-medium">Invoice {formatRm(row.invoice)}</span>
          {seesPayments && (
            <>
              <span>Received {formatRm(row.received)}</span>
              <StatusBadge tone={paymentStatus(row).tone}>
                {paymentStatus(row).label}
              </StatusBadge>
              {row.daysOutstanding !== null && (
                <StatusBadge tone={ageingTone(row.daysOutstanding)}>
                  {row.daysOutstanding} days
                </StatusBadge>
              )}
            </>
          )}
        </div>
      ),
    },
    ...(seesCost
      ? [
          {
            key: "margin",
            header: "Cost / margin",
            className: AMOUNTS,
            numeric: true,
            cell: (row: SummaryRow) => (
              <div className="flex flex-col items-end">
                <span className="text-bad">
                  Cost {row.cost === null ? "–" : formatRm(row.cost)}
                </span>
                <span className="font-medium">
                  <Signed amount={row.margin?.margin ?? null} />
                </span>
                <span>{percent(row.margin?.marginPct ?? null)}</span>
              </div>
            ),
          },
        ]
      : []),
    {
      key: "stage",
      header: "Stage",
      className: CELL,
      cell: (row) => (
        <div className="flex w-36 flex-col gap-1">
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
        </div>
      ),
    },
    {
      key: "site",
      header: "Site",
      className: CELL,
      cell: (row) => (
        <div className="flex flex-col">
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
