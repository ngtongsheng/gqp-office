import { FileText, LayoutDashboard, Plus, Search, Target } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { DataTable } from "@/components/app/data-table";
import { DownloadCsvButton } from "@/components/app/download-csv-button";
import { EmptyState } from "@/components/app/empty-state";
import { PageHeader } from "@/components/app/page-header";
import { PasteImportDialog } from "@/components/app/paste-import-dialog";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  canEditRegister,
  canEnterPayments,
  canKeyInMof,
  isManager,
} from "@/lib/auth/job-role";
import { seesMofCost } from "@/lib/auth/page-access";
import { requirePage } from "@/lib/auth/require-page";
import { getTeamDirectory } from "@/lib/auth/team-directory";
import { summariseCollection } from "@/lib/domain/collection";
import { salesTotals, yearPace } from "@/lib/domain/order-rollup";
import { todayMyt } from "@/lib/format/date";
import { formatRm, sumRm } from "@/lib/format/money";
import { loadWorkCalendar } from "@/lib/work-calendar";
import {
  loadCollectionOrders,
  loadPaymentThreshold,
} from "../collection/collection-data";
import { PaymentsDialog } from "../collection/payments-dialog";
import { loadDashboardOrders } from "../dashboard/dashboard-orders";
import { loadPerformance } from "../performance/performance-data";
import { importMofs, previewMofImport } from "./import-actions";
import { parseMofFilters, seesOnlyOwnMofs, visibleMofs } from "./mof-filters";
import { mofImportFields } from "./mof-import";
import { RegisterCards } from "./register-cards";
import { registerColumns } from "./register-columns";
import { SalespersonSalesTable } from "./salesperson-sales";
import { salespersonSales } from "./salesperson-sales-data";
import { MofStage, MofStageLabel } from "./schemas";
import {
  inMonth,
  inYear,
  loadSummary,
  MONTHS,
  monthValue,
  parseSummaryMonth,
  parseSummaryYear,
  summaryTotals,
  summaryYears,
} from "./summary/summary-data";

export const metadata: Metadata = { title: "MOF Register" };

const ALL = "all";

export default async function MofRegisterPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const me = await requirePage("mof");
  const seesCost = await seesMofCost(me);
  const params = await searchParams;
  const filters = parseMofFilters(params);
  const ownOnly = seesOnlyOwnMofs(me.jobRole);
  const canEdit = canKeyInMof(me.jobRole);
  const [all, team] = await Promise.all([
    loadSummary(seesCost),
    getTeamDirectory(),
  ]);
  const thisYear = Number(todayMyt().slice(0, 4));
  const years = summaryYears(all, thisYear);
  const year = parseSummaryYear(params.year, years);
  const month = parseSummaryMonth(params.month);
  const rows = visibleMofs(inMonth(inYear(all, year), month), me, filters);
  const today = todayMyt();
  // As the database allows: managers, Purchasing, and salespeople for their own orders.
  const seesPayments =
    ownOnly || isManager(me.jobRole) || me.jobRole === "support";
  // The boxes are for the people who see cost; everyone else gets the list alone.
  const orders = seesCost ? await loadDashboardOrders() : null;
  const thisYearSales = summaryTotals(inYear(all, thisYear));
  // Targets and everyone's sales are for managers only.
  const bySalesperson =
    orders && isManager(me.jobRole)
      ? {
          rows: salespersonSales(
            orders,
            (await loadPerformance(false)).people,
            today,
          ),
          pace: yearPace(today, await loadWorkCalendar("mon-fri")),
        }
      : null;
  const [collection, threshold] = seesPayments
    ? await Promise.all([loadCollectionOrders(), loadPaymentThreshold()])
    : [[], 0];
  const moneyOf = new Map(collection.map((order) => [order.id, order]));
  // Targets are kept on the People page, which only admins open.
  const canSetTargets = me.role === "admin";
  const filtered =
    year !== null ||
    month !== null ||
    filters.stage !== undefined ||
    filters.person !== undefined;

  return (
    <div className="flex flex-col gap-4">
      <PageHeader
        title={ownOnly ? "My Sales" : "MOF register"}
        description={
          ownOnly
            ? "Every MOF registered under your name. This is your sales achievement."
            : "Register the MOF as soon as the client's PO or LOA comes in. It updates the salesperson's sales, Collection and Site Work straight away."
        }
        actions={
          <>
            <DownloadCsvButton
              path={seesCost ? "/mofs/summary/export" : "/mofs/export"}
              query={{
                stage: filters.stage,
                month: month ?? undefined,
                person: filters.person,
                year: year === null ? "all" : String(year),
              }}
            />
            {seesCost && me.jobRole !== "support" && (
              <Button asChild variant="outline">
                <Link href="/mofs/dashboard">
                  <LayoutDashboard data-icon="inline-start" />
                  MOF summary
                </Link>
              </Button>
            )}
            {canSetTargets && (
              <Button asChild variant="outline">
                <Link href="/people">
                  <Target data-icon="inline-start" />
                  Targets
                </Link>
              </Button>
            )}
            {canEditRegister(me.jobRole) && (
              <PasteImportDialog
                title="Paste MOFs from sheet"
                description="One row per product. An MOF with several products repeats its MOF no. on each row. An MOF already in the register is changed only in the columns you paste; a changed contract sum or VO is logged as Imported."
                kinds={[
                  {
                    value: "mofs",
                    label: "MOFs",
                    columns: mofImportFields(seesCost).map(
                      (field) => field.label,
                    ),
                  },
                ]}
                preview={previewMofImport}
                save={importMofs}
              />
            )}
            {canEdit && (
              <Button asChild>
                <Link href="/mofs/new">
                  <Plus data-icon="inline-start" />
                  Register new MOF
                </Link>
              </Button>
            )}
          </>
        }
      />
      {orders && (
        <RegisterCards
          {...salesTotals(orders, today)}
          balance={sumRm(orders.map((order) => order.outstanding))}
          marginPct={thisYearSales.marginPct}
        />
      )}
      {bySalesperson && (
        <SalespersonSalesTable
          {...bySalesperson}
          year={thisYear}
          monthName={MONTHS[Number(today.slice(5, 7)) - 1]}
        />
      )}
      <form action="/mofs" className="flex flex-wrap items-center gap-2">
        <Select name="year" defaultValue={year === null ? ALL : String(year)}>
          <SelectTrigger aria-label="Year" className="w-32">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {years.map((option) => (
              <SelectItem key={option} value={String(option)}>
                {option}
              </SelectItem>
            ))}
            <SelectItem value={ALL}>All years</SelectItem>
          </SelectContent>
        </Select>
        <Select name="month" defaultValue={month ?? ALL}>
          <SelectTrigger aria-label="Month" className="w-36">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={ALL}>All months</SelectItem>
            {MONTHS.map((name, index) => (
              <SelectItem key={name} value={monthValue(index)}>
                {name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select name="stage" defaultValue={filters.stage ?? ALL}>
          <SelectTrigger aria-label="Stage" className="w-56">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={ALL}>All stages</SelectItem>
            {MofStage.options.map((stage) => (
              <SelectItem key={stage} value={stage}>
                {MofStageLabel[stage]}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        {!ownOnly && (
          <Select name="person" defaultValue={filters.person ?? ALL}>
            <SelectTrigger aria-label="Person" className="w-44">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL}>Everyone</SelectItem>
              {team.map((member) => (
                <SelectItem key={member.id} value={member.id}>
                  {member.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}
        <Button type="submit" variant="outline">
          <Search data-icon="inline-start" />
          Filter
        </Button>
        {filtered && (
          <Button asChild variant="ghost">
            <Link href="/mofs">Clear</Link>
          </Button>
        )}
      </form>
      <p className="text-sm text-muted-foreground">
        {rows.length} MOFs · {formatRm(summaryTotals(rows).invoice)}
      </p>
      <DataTable
        stickyHeader
        rows={rows}
        getRowKey={(row) => row.id}
        empty={
          <EmptyState
            icon={FileText}
            title={filtered ? "No MOFs match" : "No MOFs yet"}
            description={
              filtered
                ? "Try a different year, month, stage or person, or show everything."
                : canEdit
                  ? "Register a new MOF once the PO or LOA comes in."
                  : "MOFs appear here once they are registered."
            }
          />
        }
        columns={registerColumns({
          seesCost,
          seesPayments,
          canEdit,
          paymentsButton: (row) => {
            const order = moneyOf.get(row.id);
            if (!order) return null;
            return (
              <PaymentsDialog
                mofId={row.id}
                title={`${row.mofNo} · ${row.projectName}`}
                outstanding={
                  summariseCollection(
                    order.invoice,
                    order.payments.map((payment) => payment.amount),
                    threshold,
                  ).outstanding
                }
                payments={order.payments}
                invoices={order.invoices}
                canEnter={canEnterPayments(me.jobRole)}
                today={today}
                addLabel="+ Invoice / payment"
              />
            );
          },
        })}
      />
    </div>
  );
}
