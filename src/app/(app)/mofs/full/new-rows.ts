import type { EditableField } from "./cell-edits";
import { splitCustomer } from "./customer-text";

export type NewField = EditableField;

/** A typed new row; what is left empty is not sent. */
export type NewRow = Partial<
  Record<Exclude<NewField, "qty" | "siteStage">, string>
>;

/** The paste import's column for each typed cell, so a new row is checked like a pasted one. */
const HEADERS: Record<Exclude<NewField, "qty" | "siteStage">, string> = {
  mofNo: "MOF no",
  loaDate: "MOF Date",
  salespersonId: "Salesperson",
  companyName: "Company",
  projectName: "Project",
  scope: "Scope",
  total: "Contract sum",
  received: "Received (RM)",
  unijoyM2: "Unijoy m2",
  invoiceNo: "Invoice no",
  invoiceDate: "Invoice date",
  customer: "Customer",
  installerName: "Installer",
  retentionPct: "Retention %",
  cost: "Cost",
  deliveryDate: "Delivery date",
  stage: "Stage",
  latestUpdate: "Latest update",
};

export const newRowFields = (entersPayments: boolean) =>
  (Object.keys(HEADERS) as (keyof typeof HEADERS)[]).filter(
    (field) => entersPayments || field !== "received",
  );

/** Tab-separated text with a heading row, as if copied from a sheet. */
export function newRowsText(rows: readonly NewRow[]): string {
  // The one Customer cell goes in as the sheet's two columns.
  const split = rows.map(({ customer, ...row }) => ({
    ...row,
    ...(customer && splitCustomer(customer)),
  }));
  const headers: Record<string, string> = {
    ...HEADERS,
    customerName: "Customer name",
    customerMobile: "Customer contact",
  };
  const fields = newRowFields(true)
    .flatMap<string>((field) =>
      field === "customer" ? ["customerName", "customerMobile"] : [field],
    )
    .filter((field) =>
      split.some((row) => (row as Record<string, string>)[field]?.trim()),
    );
  const cell = (value = "") => value.replace(/[\t\r\n"]+/g, " ").trim();
  return [
    fields.map((field) => headers[field]),
    ...split.map((row) =>
      fields.map((field) => cell((row as Record<string, string>)[field])),
    ),
  ]
    .map((line) => line.join("\t"))
    .join("\n");
}
