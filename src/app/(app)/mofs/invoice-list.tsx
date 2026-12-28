"use client";

import { Trash2 } from "lucide-react";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { submitKeepingValues } from "@/lib/form/submit-keeping-values";
import { formatDate } from "@/lib/format/date";
import { formatRm } from "@/lib/format/money";
import { addInvoice, removeInvoice } from "./invoice-actions";
import type { Invoice } from "./invoice-types";

/** A MOF's invoices, and a form to add the next one. */
export function InvoiceList({
  mofId,
  invoices,
  canEnter,
}: {
  mofId: string;
  invoices: Invoice[];
  canEnter: boolean;
}) {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function save(formData: FormData, form: HTMLFormElement) {
    startTransition(async () => {
      const result = await addInvoice(formData);
      setError(result.error);
      if (!result.error) {
        toast.success("Invoice added.");
        form.reset();
      }
    });
  }

  function remove(invoiceId: string) {
    startTransition(async () => {
      const result = await removeInvoice(invoiceId);
      if (result.error) toast.error(result.error);
      else toast.success("Invoice removed.");
    });
  }

  return (
    <div className="flex flex-col gap-3">
      {invoices.length === 0 ? (
        <p className="text-sm text-warn">Invoice not issued yet.</p>
      ) : (
        <ol className="flex flex-col divide-y rounded-lg border">
          {invoices.map((invoice, index) => (
            <li
              key={invoice.id}
              className="flex flex-wrap items-center gap-3 px-3 py-2 text-sm"
            >
              <span className="text-muted-foreground">Invoice {index + 1}</span>
              <span className="min-w-0 flex-1 truncate font-mono">
                {invoice.invoiceNo ?? "–"}
              </span>
              <span className="font-mono tabular-nums">
                {invoice.invoiceDate ? formatDate(invoice.invoiceDate) : "–"}
              </span>
              <span className="font-mono font-medium tabular-nums">
                {invoice.amount === null ? "" : formatRm(invoice.amount)}
              </span>
              {canEnter && (
                <Button
                  size="icon-sm"
                  variant="ghost"
                  aria-label={`Remove invoice ${index + 1}`}
                  disabled={pending}
                  onClick={() => remove(invoice.id)}
                >
                  <Trash2 />
                </Button>
              )}
            </li>
          ))}
        </ol>
      )}
      {canEnter && (
        <form
          onSubmit={submitKeepingValues(save)}
          className="grid items-end gap-3 sm:grid-cols-[1fr_1fr_1fr_auto]"
        >
          <input type="hidden" name="mofId" value={mofId} />
          <Field>
            <FieldLabel htmlFor={`invoiceNo-${mofId}`}>Invoice no.</FieldLabel>
            <Input
              id={`invoiceNo-${mofId}`}
              name="invoiceNo"
              maxLength={100}
              required
            />
          </Field>
          <Field>
            <FieldLabel htmlFor={`invoiceDate-${mofId}`}>
              Invoice date
            </FieldLabel>
            <Input
              id={`invoiceDate-${mofId}`}
              name="invoiceDate"
              type="date"
              required
            />
          </Field>
          <Field>
            <FieldLabel htmlFor={`invoiceAmount-${mofId}`}>
              Amount (RM)
            </FieldLabel>
            <Input
              id={`invoiceAmount-${mofId}`}
              name="amount"
              inputMode="decimal"
              placeholder="Optional"
            />
          </Field>
          <Button type="submit" variant="outline" disabled={pending}>
            Add invoice
          </Button>
        </form>
      )}
      {error && <FieldError>{error}</FieldError>}
    </div>
  );
}
