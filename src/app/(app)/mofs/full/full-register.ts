import { z } from "zod";
import { formatDate } from "@/lib/format/date";
import { sumRm } from "@/lib/format/money";
import { roundQuantity } from "@/lib/format/quantity";
import { JobScopeLabel, MofStageLabel } from "../schemas";
import type { SummaryRow } from "../summary/summary-data";

export type FullColumn = {
  label: string;
  kind: "text" | "rm" | "percent" | "m2" | "qty" | "days" | "date";
  value: (row: SummaryRow) => string | number | null;
};

const column = (
  label: string,
  value: FullColumn["value"],
  kind: FullColumn["kind"] = "text",
): FullColumn => ({ label, value, kind });

const SHORT_MONTHS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

/** "Dec-26" for any day in December 2026. */
export const salesMonth = (date: string) =>
  `${SHORT_MONTHS[Number(date.slice(5, 7)) - 1]}-${date.slice(2, 4)}`;

/**
 * The Full register's columns in order. Money received only for people who can read payments,
 * cost and margin only for people who may see cost.
 */
export function fullColumns({
  seesCost,
  seesPayments,
}: {
  seesCost: boolean;
  seesPayments: boolean;
}): FullColumn[] {
  return [
    column("MOF no.", (r) => r.mofNo),
    column("LOA date", (r) => r.loaDate, "date"),
    column("Sales month", (r) => salesMonth(r.loaDate)),
    column("Salesperson", (r) => r.people),
    column("Company", (r) => r.companyName),
    column("Project", (r) => r.projectName),
    column("Customer contact", (r) => r.customerContact),
    column("Invoice email to", (r) => r.accountsContact),
    column("Job scope", (r) => JobScopeLabel[r.scope]),
    column("Product", (r) => r.products),
    column("Stock type", (r) => r.stock),
    column("Installer", (r) => r.installer),
    column("Invoice (RM)", (r) => r.invoice, "rm"),
    ...(seesPayments
      ? [
          column("Received (RM)", (r) => r.received, "rm"),
          column("Balance (RM)", (r) => r.balance, "rm"),
          column("Received %", (r) => r.receivedPct, "percent"),
        ]
      : []),
    column("Retention", (r) => r.retentionPct, "percent"),
    column("Invoice no.", (r) => r.invoiceNo),
    column("Invoice date", (r) => r.invoiceDate, "date"),
    ...(seesPayments
      ? [column("Days outstanding", (r) => r.daysOutstanding, "days")]
      : []),
    ...(seesCost
      ? [
          column("Cost (RM)", (r) => r.cost, "rm"),
          column("Margin (RM)", (r) => r.margin?.margin ?? null, "rm"),
          column("Margin %", (r) => r.margin?.marginPct ?? null, "percent"),
          ...(seesPayments
            ? [
                column(
                  "Received – cost",
                  (r) =>
                    r.cost === null ? null : sumRm([r.received, -r.cost]),
                  "rm",
                ),
              ]
            : []),
        ]
      : []),
    column("Unijoy m²", (r) => r.unijoyM2 || null, "m2"),
    column("Total qty", (r) => r.qty || null, "qty"),
    column("Delivery date", (r) => r.deliveryDate, "date"),
    column("Delivery status", (r) => r.delivery),
    column("Purchase / shipment", (r) => r.shipment),
    column("Project stage", (r) => MofStageLabel[r.stage]),
    column("Progress", (r) => r.progress, "percent"),
    column("Latest update", (r) => r.latestUpdate),
    column("Update date", (r) => r.latestUpdateOn, "date"),
  ];
}

/** One total per money and quantity column, cancelled orders left out; null elsewhere. */
export function fullTotals(
  columns: readonly FullColumn[],
  rows: readonly SummaryRow[],
): (number | null)[] {
  const live = rows.filter((row) => row.stage !== "cancelled");
  return columns.map(({ kind, value }) => {
    if (kind !== "rm" && kind !== "m2" && kind !== "qty") return null;
    const values = live.map((row) => Number(value(row) ?? 0));
    return kind === "rm"
      ? sumRm(values)
      : roundQuantity(values.reduce((total, n) => total + n, 0));
  });
}

const fullParams = z.object({
  month: z
    .string()
    .regex(/^\d{4}-(0[1-9]|1[0-2])$/)
    .optional()
    .catch(undefined),
});

/** The month filter, "2026-12"; anything else means every month. */
export const parseFullMonth = (value: unknown): string | undefined =>
  fullParams.parse({ month: value }).month;

/** A cell as text, for the CSV file and Copy list. Money and counts stay plain numbers. */
export function cellText(
  kind: FullColumn["kind"],
  value: string | number | null,
): string {
  if (value === null || value === "") return "";
  if (kind === "date") return formatDate(String(value));
  if (kind === "percent") return `${value}%`;
  return String(value);
}
