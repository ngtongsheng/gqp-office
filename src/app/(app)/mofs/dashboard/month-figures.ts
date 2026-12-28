import { endOfMonth, startOfMonth } from "@/lib/domain/calendar-grid";
import { type RollupOrder, salesTotals } from "@/lib/domain/order-rollup";
import type { CalendarDate } from "@/lib/format/date";

/** The report month asked for as "YYYY-MM"; anything else is the month of `today`. */
export function parseReportMonth(
  asked: string | string[] | undefined,
  today: CalendarDate,
): CalendarDate {
  return typeof asked === "string" && /^\d{4}-(0[1-9]|1[0-2])$/.test(asked)
    ? `${asked}-01`
    : startOfMonth(today);
}

/** Orders dated in the report month, and in its year up to the end of that month. */
export function monthSales(
  orders: readonly RollupOrder[],
  month: CalendarDate,
) {
  const end = endOfMonth(month);
  return salesTotals(
    orders.filter((order) => order.loaDate <= end),
    end,
  );
}

/** A share as a whole percentage, or a dash when there is nothing to share. */
export const shareOf = (part: number, whole: number) =>
  whole === 0 || part === 0 ? "–" : `${Math.round((part / whole) * 100)}%`;
