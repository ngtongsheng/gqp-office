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
import { canEditRegister, canKeyInMof, isManager } from "@/lib/auth/job-role";
import { seesMofCost } from "@/lib/auth/page-access";
import { requirePage } from "@/lib/auth/require-page";
import { getTeamDirectory } from "@/lib/auth/team-directory";
import { todayMyt } from "@/lib/format/date";
import { loadUnijoyYear } from "../dashboard/unijoy-data";
import { importMofs, previewMofImport } from "./import-actions";
import { parseMofFilters, seesOnlyOwnMofs, visibleMofs } from "./mof-filters";
import { mofImportFields } from "./mof-import";
import { registerColumns } from "./register-columns";
import { RegisterTotals } from "./register-totals";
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
  // The boxes are for the people who see cost; everyone else gets the list alone.
  const summary = seesCost
    ? {
        totals: summaryTotals(rows),
        // A yearly company figure, so the month, stage and person filters leave it alone.
        unijoy: await loadUnijoyYear(`${year ?? thisYear}-01-01`),
      }
    : null;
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
            : "One line per MOF. Cancelled orders are left out of the totals."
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
      {summary && <RegisterTotals {...summary} />}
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
          // As the database allows: managers, Purchasing, and salespeople for their own orders.
          seesPayments:
            ownOnly || isManager(me.jobRole) || me.jobRole === "support",
          canEdit,
        })}
      />
    </div>
  );
}
