import { z } from "zod";

/** The invoice columns read with a MOF. */
export const INVOICE_COLUMNS =
  "id, invoice_no, invoice_date, amount, created_at";

export const invoiceRow = z.object({
  id: z.string(),
  invoice_no: z.string().nullable(),
  invoice_date: z.string().nullable(),
  amount: z.number().nullable(),
  created_at: z.string(),
});

export type Invoice = {
  id: string;
  invoiceNo: string | null;
  invoiceDate: string | null;
  amount: number | null;
};

/** Oldest first, so the list reads first, second, third invoice. */
export const invoicesFrom = (rows: z.infer<typeof invoiceRow>[]): Invoice[] =>
  [...rows]
    .sort(
      (a, b) =>
        (a.invoice_date ?? "9999").localeCompare(b.invoice_date ?? "9999") ||
        a.created_at.localeCompare(b.created_at),
    )
    .map((row) => ({
      id: row.id,
      invoiceNo: row.invoice_no,
      invoiceDate: row.invoice_date,
      amount: row.amount,
    }));
