import { FileText, LayoutDashboard, Plus, Search } from "lucide-react";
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
  canReviewMofSummary,
  canSeeRegisterMargin,
  isManager,
} from "@/lib/auth/job-role";
import { seesMofCost } from "@/lib/auth/page-access";
import { requirePage } from "@/lib/auth/require-page";
import { getTeamDirectory } from "@/lib/auth/team-directory";
import { summariseCollection } from "@/lib/domain/collection";
import { todayMyt } from "@/lib/format/date";
import { formatRm } from "@/lib/format/money";
import {
  loadCollectionOrders,
  loadPaymentThreshold,
} from "../collection/collection-data";
import { PaymentsDialog } from "../collection/payments-dialog";
import { FullRegisterView } from "./full/full-register-view";
import { importMofs, previewMofImport } from "./import-actions";
import {
  ONGOING,
  parseMofFilters,
  seesOnlyOwnMofs,
  visibleMofs,
} from "./mof-filters";
import { mofImportFields } from "./mof-import";
import { PaymentSelect } from "./payment-select";
import { PoTrackingView } from "./po/po-tracking-view";
import { registerColumns } from "./register-columns";
import { RegisterSummary } from "./register-summary";
import { RegisterTabs } from "./register-tabs";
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
  const canReview = canReviewMofSummary(me.jobRole);
  if (canReview && params.tab === "summary") {
    return (
      <div className="flex flex-col gap-4">
        <PageHeader
          title="MOF register"
          description="This year's sales and collection. Cancelled orders are left out."
          actions={<RegisterTabs active="summary" summary />}
        />
        <RegisterSummary
          rows={all}
          showsMargin={canSeeRegisterMargin(me.jobRole)}
        />
      </div>
    );
  }
  if (!ownOnly && params.tab === "full") {
    return (
      <div className="flex flex-col gap-4">
        <PageHeader
          title="MOF register"
          description="Every column of every MOF. Cancelled orders are greyed and left out of the totals."
          actions={<RegisterTabs active="full" summary={canReview} />}
        />
        <FullRegisterView me={me} params={params} />
      </div>
    );
  }
  if (!ownOnly && params.tab === "po") {
    return (
      <div className="flex flex-col gap-4">
        <PageHeader
          title="MOF register"
          description="Every supplier PO, from ordering to arrival."
          actions={<RegisterTabs active="po" summary={canReview} />}
        />
        <PoTrackingView />
      </div>
    );
  }
  const thisYear = Number(todayMyt().slice(0, 4));
  const years = summaryYears(all, thisYear);
  const year = parseSummaryYear(params.year, years);
  const month = parseSummaryMonth(params.month);
  const rows = visibleMofs(inMonth(inYear(all, year), month), me, filters);
  const today = todayMyt();
  // As the database allows: managers, Purchasing, and salespeople for their own orders.
  const seesPayments =
    ownOnly || isManager(me.jobRole) || me.jobRole === "support";
  const [collection, threshold] = seesPayments
    ? await Promise.all([loadCollectionOrders(), loadPaymentThreshold()])
    : [[], 0];
  const moneyOf = new Map(collection.map((order) => [order.id, order]));
  const filtered =
    year !== null ||
    month !== null ||
    filters.stage !== undefined ||
    filters.pay !== undefined ||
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
            {!ownOnly && <RegisterTabs active="list" summary={canReview} />}
            <DownloadCsvButton
              path={seesCost ? "/mofs/summary/export" : "/mofs/export"}
              query={{
                stage: filters.stage,
                pay: filters.pay,
                month: month ?? undefined,
                person: filters.person,
                year: year === null ? "all" : String(year),
              }}
            />
            {seesCost && me.jobRole !== "support" && (
              <Button asChild variant="outline">
                <Link href="/mofs/dashboard">
                  <LayoutDashboard data-icon="inline-start" />
                  Dashboard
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
                    columns: mofImportFields(
                      seesCost,
                      canEnterPayments(me.jobRole),
                    ).map((field) => field.label),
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
        {seesPayments && <PaymentSelect value={filters.pay} allValue={ALL} />}
        <Select name="stage" defaultValue={filters.stage ?? ALL}>
          <SelectTrigger aria-label="Stage" className="w-56">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={ALL}>All stages</SelectItem>
            <SelectItem value={ONGOING}>All ongoing</SelectItem>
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
          seesMargin: canSeeRegisterMargin(me.jobRole),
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
