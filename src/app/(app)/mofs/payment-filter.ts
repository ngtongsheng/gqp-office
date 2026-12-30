/** The Payment filter: orders not invoiced yet, or by how much of the invoice has come in. */
export const PAYMENT_FILTERS = [
  "uninvoiced",
  "unpaid",
  "30",
  "50",
  "75",
  "90",
  "95",
  "paid",
] as const;
export type PaymentFilter = (typeof PAYMENT_FILTERS)[number];

export const PAYMENT_FILTER_LABEL: Record<PaymentFilter, string> = {
  uninvoiced: "Not yet invoiced",
  unpaid: "Not fully paid",
  "30": "Received below 30%",
  "50": "Received below 50%",
  "75": "Received below 75%",
  "90": "Received below 90%",
  "95": "Received below 95%",
  paid: "Fully paid (100%)",
};

export type PaymentFacts = {
  invoice: number;
  received: number;
  invoiceNo: string | null;
  invoiceDate: string | null;
};

export function matchesPayment(
  row: PaymentFacts,
  wanted: PaymentFilter,
): boolean {
  if (wanted === "uninvoiced") return !row.invoiceNo && !row.invoiceDate;
  if (row.invoice <= 0) return false;
  if (wanted === "paid") return row.received >= row.invoice;
  const percent = wanted === "unpaid" ? 100 : Number(wanted);
  // In sen, so a part payment of exactly the percentage is not "below" it.
  return Math.round(row.received * 100) < Math.round(row.invoice * percent);
}
