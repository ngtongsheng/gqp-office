import { marginOf, receivedPct } from "@/lib/domain/mof-summary";
import { formatRm, sumRm } from "@/lib/format/money";
import type { EditableField } from "./cell-edits";

type Values = Partial<Record<EditableField, string>>;

const amount = (text: string | undefined) => {
  const value = Number(text);
  return text && Number.isFinite(value) ? value : null;
};

/**
 * What the calculated columns show while a row's money is being typed, before it is saved.
 * Null when nothing that feeds the column was typed.
 */
export function liveValue(
  label: string,
  saved: Values,
  typed: Values | undefined,
): string | null {
  if (!typed) return null;
  if (!("total" in typed || "received" in typed || "cost" in typed)) {
    return null;
  }
  const values = { ...saved, ...typed };
  const total = amount(values.total) ?? 0;
  const received = amount(values.received) ?? 0;
  const cost = amount(values.cost);
  const margin = cost === null ? null : marginOf(total, cost);
  switch (label) {
    case "Balance (RM)":
      return formatRm(Math.max(0, sumRm([total, -received])));
    case "Received %":
      return `${receivedPct(total, received) ?? 0}%`;
    case "Margin (RM)":
      return margin ? formatRm(margin.margin) : "";
    case "Margin %":
      return margin?.marginPct == null ? "" : `${margin.marginPct}%`;
    case "Received – cost":
      return cost === null ? "" : formatRm(sumRm([received, -cost]));
    default:
      return null;
  }
}
