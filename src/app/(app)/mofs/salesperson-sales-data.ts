import { z } from "zod";
import {
  type RollupOrder,
  salespersonRows,
  salesTotals,
} from "@/lib/domain/order-rollup";
import type { CalendarDate } from "@/lib/format/date";
import { createClient } from "@/lib/supabase/server";
import { refreshYearlyTargets } from "@/lib/yearly-targets";

export type SalesPerson = {
  id: string;
  name: string;
  yearlyTarget: number | null;
};

const targetRows = z.array(
  z.object({
    id: z.string(),
    full_name: z.string().nullable(),
    yearly_target: z.coerce.number().nullable(),
  }),
);

/** Names and this year's targets; the database returns none to people who may not see them. */
export async function loadSalesTargets(): Promise<SalesPerson[]> {
  // Targets are copied onto profiles; on 1 January the copy is last year's until refreshed.
  await refreshYearlyTargets();
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("mof_sales_targets");
  if (error) throw new Error(`Could not load targets: ${error.message}`);
  return targetRows.parse(data).map((row) => ({
    id: row.id,
    name: row.full_name ?? "Unnamed",
    yearlyTarget: row.yearly_target,
  }));
}

export type SalespersonSales = {
  id: string;
  name: string;
  month: number;
  year: number;
  target: number | null;
  mofs: number;
  outstanding: number;
};

/**
 * One row per person with a yearly target or sales this year. An order shared by two counts
 * for its first salesperson, as on the dashboard.
 */
export function salespersonSales(
  orders: readonly RollupOrder[],
  people: readonly SalesPerson[],
  today: CalendarDate,
): SalespersonSales[] {
  const totals = new Map(
    salespersonRows(orders, today).map((row) => [row.personId, row]),
  );
  return people
    .map((person) => {
      const theirs = orders.filter(
        (order) => order.salespersonId === person.id,
      );
      const total = totals.get(person.id);
      return {
        id: person.id,
        name: person.name,
        month: salesTotals(theirs, today).month.value,
        year: total?.yearValue ?? 0,
        target: person.yearlyTarget,
        mofs: total?.yearCount ?? 0,
        outstanding: total?.outstanding ?? 0,
      };
    })
    .filter((row) => row.target !== null || row.mofs > 0)
    .sort((a, b) => (b.target ?? 0) - (a.target ?? 0));
}
