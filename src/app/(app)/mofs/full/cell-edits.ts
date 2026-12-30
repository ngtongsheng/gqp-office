import { z } from "zod";
import { mofCostSchema, mofFormSchema } from "../schemas";

const form = mofFormSchema.shape;

/** The columns that can be typed into, by the label they carry in the Full register. */
export const EDITABLE = {
  "LOA date": "loaDate",
  Salesperson: "salespersonId",
  Company: "companyName",
  Project: "projectName",
  "Job scope": "scope",
  "Invoice (RM)": "total",
  "Invoice no.": "invoiceNo",
  "Invoice date": "invoiceDate",
  "Customer contact": "customerContact",
  "Invoice email to": "accountsContact",
  Installer: "installerName",
  Retention: "retentionPct",
  "Cost (RM)": "cost",
  "Delivery date": "deliveryDate",
  "Project stage": "stage",
  "Latest update": "latestUpdate",
} as const;
export type EditableField = (typeof EDITABLE)[keyof typeof EDITABLE];

export const editableField = (label: string): EditableField | null =>
  (EDITABLE as Record<string, EditableField>)[label] ?? null;

/** One MOF's changed cells as typed; a cell left alone is not sent. */
export const cellEditsSchema = z
  .array(
    z
      .object({
        id: z.uuid(),
        loaDate: form.loaDate,
        salespersonId: form.salespersonId,
        companyName: form.companyName,
        projectName: form.projectName,
        scope: form.scope,
        total: form.contractSum,
        invoiceNo: form.invoiceNo,
        invoiceDate: form.invoiceDate,
        customerContact: form.customerContact,
        accountsContact: form.accountsContact,
        installerName: form.installerName,
        retentionPct: form.retentionPct,
        cost: mofCostSchema.shape.cost,
        deliveryDate: form.deliveryDate,
        stage: form.stage,
        latestUpdate: form.latestUpdate,
      })
      .partial()
      .required({ id: true }),
  )
  .min(1)
  .max(500);
export type CellEdits = z.infer<typeof cellEditsSchema>;

const COLUMN: Record<EditableField, string> = {
  loaDate: "loa_date",
  salespersonId: "salesperson_id",
  companyName: "company_name",
  projectName: "project_name",
  scope: "scope",
  total: "total",
  invoiceNo: "invoice_no",
  invoiceDate: "invoice_date",
  customerContact: "customer_contact",
  accountsContact: "accounts_contact",
  installerName: "installer_name",
  retentionPct: "retention_pct",
  cost: "cost",
  deliveryDate: "delivery_date",
  stage: "stage",
  latestUpdate: "latest_update",
};

/** The edits under the database's column names, keeping only the cells that were sent. */
export const toCellRows = (edits: CellEdits) =>
  edits.map(({ id, ...cells }) => ({
    id,
    ...Object.fromEntries(
      Object.entries(cells)
        .filter(([, value]) => value !== undefined)
        .map(([field, value]) => [COLUMN[field as EditableField], value]),
    ),
  }));
