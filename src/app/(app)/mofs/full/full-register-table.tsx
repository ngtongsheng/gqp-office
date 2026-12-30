import Link from "next/link";
import {
  Table,
  TableBody,
  TableCell,
  TableFooter,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { formatDayMonth } from "@/lib/format/date";
import { formatRm } from "@/lib/format/money";
import { formatQuantity } from "@/lib/format/quantity";
import { cn } from "@/lib/utils";
import { isLowMargin } from "../low-margin";
import type { SummaryRow } from "../summary/summary-data";
import { cellText, type FullColumn, fullTotals } from "./full-register";

const NUMERIC = ["rm", "percent", "m2", "qty", "days"];

const show = (kind: FullColumn["kind"], value: string | number | null) => {
  if (value === null) return "";
  if (kind === "daymonth") return formatDayMonth(String(value));
  if (kind === "rm") return formatRm(Number(value));
  if (kind === "m2" || kind === "qty") return formatQuantity(Number(value));
  return cellText(kind, value);
};

/** Amber over 60 days outstanding, red over 90. */
const daysTone = (days: number) =>
  days > 90 ? "font-medium text-bad" : days > 60 ? "font-medium text-warn" : "";

/** Every column on one wide sheet: MOF no. stays on the left, headings on top, totals below. */
export function FullRegisterTable({
  columns,
  rows,
}: {
  columns: FullColumn[];
  rows: SummaryRow[];
}) {
  const totals = fullTotals(columns, rows);
  return (
    <div className="overflow-hidden rounded-xl border bg-card *:data-[slot=table-container]:max-h-[70dvh]">
      <Table className="text-xs">
        <TableHeader className="sticky top-0 z-20 bg-sunk">
          <TableRow className="hover:bg-transparent">
            {columns.map((column, index) => (
              <TableHead
                key={column.label}
                className={cn(
                  "h-9 px-3 text-[11px] font-semibold tracking-wider whitespace-nowrap text-muted-foreground uppercase",
                  NUMERIC.includes(column.kind) && "text-right",
                  index === 0 && "sticky left-0 z-10 border-r bg-sunk",
                )}
              >
                {column.label}
              </TableHead>
            ))}
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map((row) => (
            <TableRow key={row.id} className="hover:bg-sunk">
              {columns.map((column, index) => {
                const value = column.value(row);
                return (
                  <TableCell
                    key={column.label}
                    className={cn(
                      "px-3 py-2 whitespace-nowrap",
                      NUMERIC.includes(column.kind) &&
                        "text-right font-mono tabular-nums",
                      column.kind === "days" && daysTone(Number(value)),
                      column.label.startsWith("Margin") &&
                        isLowMargin(row.margin?.marginPct) &&
                        "text-bad",
                      row.stage === "cancelled" && "text-muted-foreground",
                      index === 0 &&
                        "sticky left-0 z-10 border-r bg-card font-mono font-medium",
                    )}
                  >
                    {index === 0 ? (
                      <Link
                        href={`/mofs/${row.id}`}
                        className="hover:underline"
                      >
                        {row.mofNo}
                      </Link>
                    ) : (
                      show(column.kind, value)
                    )}
                  </TableCell>
                );
              })}
            </TableRow>
          ))}
        </TableBody>
        <TableFooter className="sticky bottom-0 z-20 bg-sunk">
          <TableRow>
            {columns.map((column, index) => (
              <TableCell
                key={column.label}
                className={cn(
                  "px-3 py-2 font-medium whitespace-nowrap",
                  index === 0
                    ? "sticky left-0 z-10 border-r bg-sunk"
                    : "text-right font-mono tabular-nums",
                )}
              >
                {index === 0 ? "Total" : show(column.kind, totals[index])}
              </TableCell>
            ))}
          </TableRow>
        </TableFooter>
      </Table>
    </div>
  );
}
