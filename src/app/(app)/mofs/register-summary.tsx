import { agedBalances, salesTotals, yearPace } from "@/lib/domain/order-rollup";
import { todayMyt } from "@/lib/format/date";
import { formatRm, sumRm } from "@/lib/format/money";
import { formatQuantity } from "@/lib/format/quantity";
import { loadWorkCalendar } from "@/lib/work-calendar";
import { loadDashboardOrders } from "../dashboard/dashboard-orders";
import { StatTile } from "../dashboard/dashboard-parts";
import { loadUnijoyYear } from "../dashboard/unijoy-data";
import { MonthlySalesTable } from "./monthly-sales";
import { percent } from "./register-columns";
import { SalespersonSalesTable } from "./salesperson-sales";
import {
  loadSalesTargets,
  monthlySales,
  salespersonSales,
} from "./salesperson-sales-data";
import {
  inYear,
  MONTHS,
  type SummaryRow,
  summaryTotals,
} from "./summary/summary-data";

/** The Summary tab: this year's figures and each salesperson against their target. */
export async function RegisterSummary({
  rows,
  showsMargin,
}: {
  rows: SummaryRow[];
  showsMargin: boolean;
}) {
  const today = todayMyt();
  const year = Number(today.slice(0, 4));
  const [orders, people, calendar, unijoy] = await Promise.all([
    loadDashboardOrders(),
    loadSalesTargets(),
    loadWorkCalendar("mon-fri"),
    loadUnijoyYear(`${year}-01-01`),
  ]);
  const sales = salesTotals(orders, today);
  const outstanding = sumRm(orders.map((order) => order.outstanding));
  const received = sumRm(
    orders.map((order) => order.invoice - order.outstanding),
  );
  const over90 = agedBalances(orders, today).find(
    (band) => band.label === "Over 90 days",
  );
  const { marginPct } = summaryTotals(inYear(rows, year));

  return (
    <>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <StatTile
          label="New MOFs this month"
          value={sales.month.count}
          note={formatRm(sales.month.value)}
        />
        <StatTile
          label="Year-to-date sales"
          value={formatRm(sales.year.value)}
          note={`${sales.year.count} MOFs`}
        />
        <StatTile
          label="Balance not yet received"
          value={formatRm(outstanding)}
          note="Including not invoiced yet"
        />
        {showsMargin && (
          <StatTile
            label="Average margin (YTD)"
            value={percent(marginPct)}
            note="MOFs with cost keyed in"
          />
        )}
        <StatTile
          label="Received"
          value={formatRm(received)}
          note={`${formatRm(over90?.outstanding ?? 0)} unpaid over 90 days`}
        />
        <StatTile
          label={`Unijoy ${unijoy.year}`}
          value={`${formatQuantity(unijoy.m2)} m²`}
          note={
            unijoy.target === null
              ? "Target not set"
              : `of ${formatQuantity(unijoy.target)} m² · ${percent((unijoy.m2 / unijoy.target) * 100)}`
          }
        />
      </div>
      <SalespersonSalesTable
        rows={salespersonSales(orders, people, today)}
        year={year}
        monthName={MONTHS[Number(today.slice(5, 7)) - 1]}
        pace={yearPace(today, calendar)}
      />
      <MonthlySalesTable
        rows={monthlySales(
          orders,
          salespersonSales(orders, people, today),
          year,
        )}
        year={year}
      />
    </>
  );
}
