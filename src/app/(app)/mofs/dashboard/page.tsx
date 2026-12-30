import { ArrowLeft } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { PageHeader } from "@/components/app/page-header";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { canSeeRegisterMargin } from "@/lib/auth/job-role";
import { seesMofCost } from "@/lib/auth/page-access";
import { requirePage } from "@/lib/auth/require-page";
import { endOfMonth } from "@/lib/domain/calendar-grid";
import { agedBalances, stageRows } from "@/lib/domain/order-rollup";
import { SUPPLIER_PO_STATUS_LABEL } from "@/lib/domain/supplier-po";
import { todayMyt } from "@/lib/format/date";
import { formatRm, sumRm } from "@/lib/format/money";
import { loadDashboardOrders } from "../../dashboard/dashboard-orders";
import { StatTile, TableSection } from "../../dashboard/dashboard-parts";
import { loadOpenProjects } from "../../dashboard/pipeline-data";
import { loadPurchasingFacts } from "../../dashboard/purchasing-data";
import { UnijoyTile } from "../../dashboard/unijoy-tile";
import { MofStageLabel } from "../schemas";
import { inYear, loadSummary, summaryTotals } from "../summary/summary-data";
import { loadDeliveryOrderCounts } from "./delivery-order-counts";
import { monthSales, parseReportMonth, shareOf } from "./month-figures";
import { ShareTable } from "./share-table";

export const metadata: Metadata = { title: "MOF dashboard" };

export default async function MofDashboardPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const me = await requirePage("mof");
  // Purchasing may see cost but not payments, so its balances would be wrong here.
  if (me.jobRole === "support" || !(await seesMofCost(me))) {
    redirect("/not-allowed");
  }

  const today = todayMyt();
  const month = parseReportMonth((await searchParams).month, today);
  const year = Number(month.slice(0, 4));
  const monthEnd = endOfMonth(month);
  const [orders, summary, projects, purchasing, inMonth, deliveries] =
    await Promise.all([
      loadDashboardOrders(),
      loadSummary(true),
      loadOpenProjects(today),
      loadPurchasingFacts(today),
      loadPurchasingFacts(month),
      loadDeliveryOrderCounts(month),
    ]);
  const sales = monthSales(orders, month);
  const yearToMonth = summaryTotals(
    inYear(summary, year).filter((row) => row.loaDate <= monthEnd),
  );
  const unpaid = sumRm(orders.map((order) => order.outstanding));
  const stages = stageRows(orders);
  const stageTotal = stages.reduce((total, row) => total + row.count, 0);
  const poTotal = purchasing.poStatuses.reduce(
    (total, row) => total + row.count,
    0,
  );
  const ages = agedBalances(orders, today);

  return (
    <div className="flex flex-col gap-4">
      <Link
        href="/mofs"
        className="inline-flex w-fit items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="size-4" />
        MOF Register
      </Link>
      <PageHeader
        title="MOF dashboard"
        description="Monthly figures follow the report month. The tables, balance and open projects are as of today. Cancelled orders are left out."
        actions={
          <form action="/mofs/dashboard" className="flex items-center gap-2">
            <Input
              type="month"
              name="month"
              aria-label="Report month"
              defaultValue={month.slice(0, 7)}
              className="w-44"
            />
            <Button type="submit" variant="outline">
              Show
            </Button>
          </form>
        }
      />
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-5">
        <StatTile label="New MOFs this month" value={sales.month.count} />
        <StatTile
          label="Sales this month"
          value={formatRm(sales.month.value)}
        />
        <StatTile
          label="POs issued this month"
          value={inMonth.posIssuedThisMonth}
        />
        <StatTile label="DOs issued this month" value={deliveries.issued} />
        {/* The whole year of the report month; only this year has a pace to keep. */}
        <UnijoyTile
          me={me}
          today={today.startsWith(`${year}-`) ? today : monthEnd}
        />
        <StatTile
          label="Sales year to date"
          value={formatRm(sales.year.value)}
        />
        <StatTile label="Balance not yet received" value={formatRm(unpaid)} />
        {canSeeRegisterMargin(me.jobRole) && (
          <StatTile
            label="Average margin % (year to date)"
            value={
              yearToMonth.marginPct === null
                ? "–"
                : `${yearToMonth.marginPct.toFixed(1)}%`
            }
            note="MOFs with a cost entered"
          />
        )}
        <StatTile label="Open projects" value={projects.length} />
        <StatTile
          label="DOs this month not yet signed"
          value={deliveries.unsigned}
        />
      </div>
      <div className="grid items-start gap-4 xl:grid-cols-2">
        <TableSection title="Project status" aside="All MOFs">
          <ShareTable
            headings={[
              "Stage",
              "No. of MOFs",
              "Invoice (RM)",
              "Balance (RM)",
              "% of MOFs",
            ]}
            rows={stages.map((row) => [
              MofStageLabel[row.stage],
              row.count,
              formatRm(row.invoice),
              formatRm(row.outstanding),
              shareOf(row.count, stageTotal),
            ])}
          />
        </TableSection>
        <div className="flex flex-col gap-4">
          <TableSection
            title="Purchasing and shipment"
            aside="All supplier POs"
          >
            <ShareTable
              headings={["Status", "No. of POs", "Late (past ETA)", "% of POs"]}
              rows={purchasing.poStatuses.map((row) => [
                SUPPLIER_PO_STATUS_LABEL[row.status],
                row.count,
                row.late,
                shareOf(row.count, poTotal),
              ])}
            />
          </TableSection>
          <TableSection
            title="Unpaid balance by age"
            aside="Days since invoice date"
          >
            <ShareTable
              headings={["Age", "No. of MOFs", "Balance (RM)", "% of balance"]}
              rows={ages.map((row) => [
                row.label,
                row.count,
                formatRm(row.outstanding),
                shareOf(row.outstanding, unpaid),
              ])}
            />
          </TableSection>
        </div>
      </div>
    </div>
  );
}
