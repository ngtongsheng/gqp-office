import { z } from "zod";
import { SITE_STAGES } from "@/lib/domain/site-stage";
import { mofCostSchema, mofFormSchema, mofLineSchema } from "../schemas";
import { splitCustomer } from "./customer-text";

const form = mofFormSchema.shape;
const line = mofLineSchema.in.shape;

/** The columns that can be typed into, by the label they carry in the Full register. */
export const EDITABLE = {
  Progress: "siteStage",
  "Unijoy m²": "unijoyM2",
  "MOF no.": "mofNo",
  "Received (RM)": "received",
  "Total qty": "qty",
  "MOF Date": "loaDate",
  Salesperson: "salespersonId",
  Company: "companyName",
  Project: "projectName",
  "Job scope": "scope",
  "Invoice (RM)": "total",
  "Invoice no.": "invoiceNo",
  "Invoice date": "invoiceDate",
  Customer: "customer",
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
        mofNo: form.mofNo,
        received: mofCostSchema.shape.cost,
        siteStage: z.enum(SITE_STAGES),
        unijoyM2: mofCostSchema.shape.cost,
        qty: line.qty,
        loaDate: form.loaDate,
        salespersonId: form.salespersonId,
        companyName: form.companyName,
        projectName: form.projectName,
        scope: form.scope,
        total: form.contractSum,
        invoiceNo: form.invoiceNo,
        invoiceDate: form.invoiceDate,
        customer: z
          .string()
          .transform(splitCustomer)
          .pipe(
            z.object({
              customerName: form.customerName,
              customerMobile: form.customerMobile,
            }),
          ),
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

const COLUMN: Record<Exclude<EditableField, "customer">, string> = {
  mofNo: "mof_no",
  received: "received",
  siteStage: "site_stage",
  unijoyM2: "unijoy_m2",
  qty: "qty",
  loaDate: "loa_date",
  salespersonId: "salesperson_id",
  companyName: "company_name",
  projectName: "project_name",
  scope: "scope",
  total: "total",
  invoiceNo: "invoice_no",
  invoiceDate: "invoice_date",
  installerName: "installer_name",
  retentionPct: "retention_pct",
  cost: "cost",
  deliveryDate: "delivery_date",
  stage: "stage",
  latestUpdate: "latest_update",
};

/** The edits under the database's column names, keeping only the cells that were sent. */
export const toCellRows = (edits: CellEdits) =>
  edits.map(({ id, customer, ...cells }) => ({
    id,
    ...(customer && {
      customer_name: customer.customerName,
      customer_mobile: customer.customerMobile,
    }),
    ...Object.fromEntries(
      Object.entries(cells)
        .filter(([, value]) => value !== undefined)
        .map(([field, value]) => [COLUMN[field as keyof typeof COLUMN], value]),
    ),
  }));
