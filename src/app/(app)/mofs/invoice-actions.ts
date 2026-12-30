"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { canEditRegister } from "@/lib/auth/job-role";
import { requirePage } from "@/lib/auth/require-page";
import { textField } from "@/lib/form/form-fields";
import { parseRm } from "@/lib/format/money";
import { logServerError } from "@/lib/log-server-error";
import { createClient } from "@/lib/supabase/server";

export type InvoiceResult = { error: string | null };

const NOT_ALLOWED =
  "Only the MD, Purchasing and HR & Accounts can change invoices.";
const TRY_AGAIN = "Could not save. Try again.";

const invoiceForm = z.object({
  mofId: z.uuid({ error: "Could not find that order. Reload the page." }),
  invoiceNo: z
    .string()
    .trim()
    .min(1, "Enter the invoice number.")
    .max(100, "Keep the invoice number under 100 characters."),
  invoiceDate: z.iso.date("Choose the invoice date."),
  // Optional: blank means the amount was not keyed in.
  amount: z
    .string()
    .trim()
    .transform((text) => (text === "" ? null : parseRm(text)))
    .refine(
      (value) => value === null || (value !== undefined && value > 0),
      "Enter an amount like 1,500.00, or leave it empty.",
    ),
});

function refresh(mofId: string) {
  revalidatePath(`/mofs/${mofId}`);
  revalidatePath("/collection");
  revalidatePath("/mofs");
}

export async function addInvoice(formData: FormData): Promise<InvoiceResult> {
  const me = await requirePage("mof");
  if (!canEditRegister(me.jobRole)) return { error: NOT_ALLOWED };

  const parsed = invoiceForm.safeParse({
    mofId: textField(formData, "mofId"),
    invoiceNo: textField(formData, "invoiceNo"),
    invoiceDate: textField(formData, "invoiceDate"),
    amount: textField(formData, "amount"),
  });
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Check the details." };
  }
  const invoice = parsed.data;

  const supabase = await createClient();
  const { error } = await supabase.from("mof_invoices").insert({
    mof_id: invoice.mofId,
    invoice_no: invoice.invoiceNo,
    invoice_date: invoice.invoiceDate,
    amount: invoice.amount,
  });
  if (error) {
    logServerError("Could not add the invoice", error, {
      profileId: me.id,
      recordId: invoice.mofId,
    });
    return { error: TRY_AGAIN };
  }
  refresh(invoice.mofId);
  return { error: null };
}

/** Removes an invoice keyed in by mistake; key it in again correctly. */
export async function removeInvoice(input: unknown): Promise<InvoiceResult> {
  const me = await requirePage("mof");
  if (!canEditRegister(me.jobRole)) return { error: NOT_ALLOWED };

  const id = z.uuid().safeParse(input);
  if (!id.success) return { error: TRY_AGAIN };

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("mof_invoices")
    .delete()
    .eq("id", id.data)
    .select("mof_id");
  if (error) {
    logServerError("Could not remove the invoice", error, {
      profileId: me.id,
      recordId: id.data,
    });
    return { error: TRY_AGAIN };
  }
  const removed = z.array(z.object({ mof_id: z.string() })).parse(data)[0];
  if (!removed) return { error: "That invoice is already removed." };
  refresh(removed.mof_id);
  return { error: null };
}
