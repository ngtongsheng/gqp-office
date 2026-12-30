import type { KeyboardEvent } from "react";
import { cn } from "@/lib/utils";
import type { NewField } from "./new-rows";

const INPUT: Partial<Record<NewField, string>> = {
  loaDate: "date",
  invoiceDate: "date",
  deliveryDate: "date",
  total: "number",
  qty: "number",
  unijoyM2: "number",
  received: "number",
  cost: "number",
  retentionPct: "number",
};

const WIDE: NewField[] = [
  "companyName",
  "projectName",
  "customerName",
  "latestUpdate",
];

const cellClass =
  "h-8 w-full min-w-28 bg-transparent px-2 text-xs outline-none focus:bg-card focus:ring-2 focus:ring-ring";

/** Enter and the up and down arrows move to the same column of the next row, as in Excel. */
function moveRow(event: KeyboardEvent<HTMLInputElement>) {
  const step =
    event.key === "ArrowUp"
      ? -1
      : ["ArrowDown", "Enter"].includes(event.key)
        ? 1
        : 0;
  if (!step) return;
  event.preventDefault();
  const { field, row } = event.currentTarget.dataset;
  document
    .querySelector<HTMLElement>(
      `[data-field="${field}"][data-row="${Number(row) + step}"]`,
    )
    ?.focus();
}

/** One typeable cell: a drop-down where there is a list, otherwise a box. */
export function SheetCell({
  field,
  label,
  rowIndex,
  value,
  options,
  onChange,
}: {
  field: NewField;
  label: string;
  rowIndex: number;
  value: string;
  options?: { value: string; label: string }[];
  onChange: (value: string) => void;
}) {
  const shared = {
    "aria-label": label,
    "data-field": field,
    "data-row": rowIndex,
    value,
  };
  if (options) {
    return (
      <select
        {...shared}
        className={cellClass}
        onChange={(e) => onChange(e.target.value)}
      >
        {value === "" && <option value="">Choose…</option>}
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    );
  }
  return (
    <input
      {...shared}
      type={INPUT[field] ?? "text"}
      step="any"
      className={cn(cellClass, WIDE.includes(field) && "min-w-56")}
      onChange={(e) => onChange(e.target.value)}
      onKeyDown={moveRow}
    />
  );
}
