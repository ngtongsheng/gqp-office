import { allowedMoves } from "@/lib/domain/mof-stages";
import { formatDayMonth } from "@/lib/format/date";
import { formatRm } from "@/lib/format/money";
import { formatQuantity } from "@/lib/format/quantity";
import { MofStageLabel } from "../schemas";
import type { SummaryRow } from "../summary/summary-data";
import { type EditableField, editableField } from "./cell-edits";
import { customerText } from "./customer-text";
import { cellText, type FullColumn } from "./full-register";

const saved = (row: SummaryRow): Record<EditableField, unknown> => ({
  mofNo: row.mofNo,
  received: row.received,
  siteStage: row.siteStage,
  qty: row.onlyLineQty,
  unijoyM2: row.unijoyM2,
  loaDate: row.loaDate,
  salespersonId: row.salespersonId,
  companyName: row.companyName,
  projectName: row.projectName,
  scope: row.scope,
  total: row.invoice,
  invoiceNo: row.invoiceNo,
  invoiceDate: row.invoiceDate,
  customer: customerText(
    row.customerName,
    row.customerMobile ?? row.customerContact,
  ),
  installerName: row.installer,
  retentionPct: row.retentionPct,
  cost: row.cost,
  deliveryDate: row.deliveryDate,
  stage: row.stage,
  latestUpdate: row.latestUpdate,
});

const shown = ({ kind, value }: FullColumn, row: SummaryRow) => {
  const cell = value(row);
  if (cell === null) return "";
  if (kind === "daymonth") return formatDayMonth(String(cell));
  if (kind === "rm") return formatRm(Number(cell));
  if (kind === "m2" || kind === "qty") return formatQuantity(Number(cell));
  return cellText(kind, cell);
};

/** The register as the spreadsheet needs it: plain text the browser can hold. */
export function sheetRows(
  columns: readonly FullColumn[],
  rows: readonly SummaryRow[],
  /** What this person may type beyond the MOF's own details. */
  may: { entersPayments: boolean; setsProgress: boolean },
) {
  const refused = [
    ...(may.entersPayments ? [] : ["received"]),
    ...(may.setsProgress ? [] : ["siteStage"]),
  ];
  return {
    columns: columns.map(({ label }) => ({
      label,
      field: refused.includes(editableField(label) ?? "")
        ? null
        : editableField(label),
    })),
    rows: rows.map((row) => {
      const values = saved(row);
      return {
        id: row.id,
        mofNo: row.mofNo,
        marginPct: row.margin?.marginPct ?? null,
        // A quantity belongs to one product; with none or several it is changed inside the MOF.
        locked: [
          ...(row.onlyLineQty === null ? (["qty"] as const) : []),
          ...(row.unijoyTypeable ? [] : (["unijoyM2"] as const)),
        ],
        shown: columns.map((column) => shown(column, row)),
        values: Object.fromEntries(
          Object.entries(values).map(([field, value]) => [
            field,
            value === null || value === undefined ? "" : String(value),
          ]),
        ),
        stages: [row.stage, ...allowedMoves(row.stage)].map((stage) => ({
          value: stage,
          label: MofStageLabel[stage],
        })),
      };
    }),
  };
}
