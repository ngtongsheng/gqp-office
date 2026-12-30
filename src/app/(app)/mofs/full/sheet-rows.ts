import { allowedMoves } from "@/lib/domain/mof-stages";
import { formatRm } from "@/lib/format/money";
import { formatQuantity } from "@/lib/format/quantity";
import { MofStageLabel } from "../schemas";
import type { SummaryRow } from "../summary/summary-data";
import { type EditableField, editableField } from "./cell-edits";
import { cellText, type FullColumn } from "./full-register";

const saved = (row: SummaryRow): Record<EditableField, unknown> => ({
  loaDate: row.loaDate,
  salespersonId: row.salespersonId,
  companyName: row.companyName,
  projectName: row.projectName,
  scope: row.scope,
  total: row.invoice,
  invoiceNo: row.invoiceNo,
  invoiceDate: row.invoiceDate,
  customerContact: row.customerContact,
  accountsContact: row.accountsContact,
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
  if (kind === "rm") return formatRm(Number(cell));
  if (kind === "m2" || kind === "qty") return formatQuantity(Number(cell));
  return cellText(kind, cell);
};

/** The register as the spreadsheet needs it: plain text the browser can hold. */
export function sheetRows(
  columns: readonly FullColumn[],
  rows: readonly SummaryRow[],
) {
  return {
    columns: columns.map(({ label }) => ({
      label,
      field: editableField(label),
    })),
    rows: rows.map((row) => {
      const values = saved(row);
      return {
        id: row.id,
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
