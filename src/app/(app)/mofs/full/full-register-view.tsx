import { Pencil, Search } from "lucide-react";
import Link from "next/link";
import { DownloadCsvButton } from "@/components/app/download-csv-button";
import { PasteImportDialog } from "@/components/app/paste-import-dialog";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { Profile } from "@/lib/auth/current-profile";
import {
  canEditRegister,
  canEditSite,
  canEnterPayments,
  canKeyInMof,
} from "@/lib/auth/job-role";
import { getTeamDirectory } from "@/lib/auth/team-directory";
import {
  SITE_STAGE_LABEL,
  SITE_STAGES,
  siteStagePercent,
} from "@/lib/domain/site-stage";
import { formatMonth } from "@/lib/format/date";
import { formatQuantity } from "@/lib/format/quantity";
import { importMofs, previewMofImport } from "../import-actions";
import { ONGOING } from "../mof-filters";
import { mofImportFields } from "../mof-import";
import { PaymentSelect } from "../payment-select";
import { JobScope, JobScopeLabel, MofStage, MofStageLabel } from "../schemas";
import { CopyListButton } from "./copy-list-button";
import { cellText, fullTotals } from "./full-register";
import { FullRegisterTable } from "./full-register-table";
import { loadFullRegister } from "./load-full-register";
import { newRowFields } from "./new-rows";
import { sheetRows } from "./sheet-rows";
import { SpreadsheetEditor } from "./spreadsheet-editor";

const ALL = "all";

/** The Full register tab: filters, the whole sheet and its buttons. */
export async function FullRegisterView({
  me,
  params,
}: {
  me: Profile;
  params: Record<string, string | string[] | undefined>;
}) {
  const [{ filters, month, months, year, years, columns, rows }, team] =
    await Promise.all([loadFullRegister(me, params), getTeamDirectory()]);
  const query = new URLSearchParams({
    tab: "full",
    ...(year && { year }),
    ...(month && { month }),
    ...(filters.stage && { stage: filters.stage }),
    ...(filters.person && { person: filters.person }),
    ...(filters.pay && { pay: filters.pay }),
  });
  if (canKeyInMof(me.jobRole) && params.edit === "1") {
    const people = team.map((member) => ({
      value: member.id,
      label: member.name,
    }));
    const scopes = JobScope.options.map((scope) => ({
      value: scope,
      label: JobScopeLabel[scope],
    }));
    const byName = (options: { label: string }[]) =>
      options.map(({ label }) => ({ value: label, label }));
    return (
      <SpreadsheetEditor
        {...sheetRows(columns, rows, {
          entersPayments: canEnterPayments(me.jobRole),
          setsProgress: canEditSite(me.jobRole),
        })}
        choices={{
          salespersonId: people,
          scope: scopes,
          siteStage: SITE_STAGES.map((stage) => ({
            value: stage,
            label: `${siteStagePercent(stage)}% · ${SITE_STAGE_LABEL[stage]}`,
          })),
        }}
        adding={
          canEditRegister(me.jobRole)
            ? {
                fields: newRowFields(canEnterPayments(me.jobRole)),
                // A new row is read like a pasted one, which names things in words.
                choices: {
                  salespersonId: byName(people),
                  scope: byName(scopes),
                  stage: byName(
                    MofStage.options.map((stage) => ({
                      label: MofStageLabel[stage],
                    })),
                  ),
                },
              }
            : null
        }
        doneHref={`/mofs?${query}`}
      />
    );
  }
  const unijoy =
    fullTotals(columns, rows)[
      columns.findIndex((column) => column.label === "Unijoy m²")
    ] ?? 0;
  const copyText = [
    columns.map((column) => column.label),
    ...rows.map((row) =>
      columns.map(({ kind, value }) =>
        cellText(kind, value(row)).replace(/\s+/g, " "),
      ),
    ),
  ]
    .map((line) => line.join("\t"))
    .join("\n");

  return (
    <>
      <form action="/mofs" className="flex flex-wrap items-center gap-2">
        <input type="hidden" name="tab" value="full" />
        <Select name="year" defaultValue={year ?? ALL}>
          <SelectTrigger aria-label="Year" className="w-32">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={ALL}>All years</SelectItem>
            {years.map((value) => (
              <SelectItem key={value} value={value}>
                {value}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select name="month" defaultValue={month ?? ALL}>
          <SelectTrigger aria-label="Month" className="w-44">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={ALL}>All months</SelectItem>
            {months.map((value) => (
              <SelectItem key={value} value={value}>
                {formatMonth(`${value}-01`)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <PaymentSelect value={filters.pay} allValue={ALL} />
        <Select name="stage" defaultValue={filters.stage ?? ALL}>
          <SelectTrigger aria-label="Project stage" className="w-56">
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
        <Select name="person" defaultValue={filters.person ?? ALL}>
          <SelectTrigger aria-label="Salesperson" className="w-44">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={ALL}>All salespeople</SelectItem>
            {team.map((member) => (
              <SelectItem key={member.id} value={member.id}>
                {member.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Button type="submit" variant="outline">
          <Search data-icon="inline-start" />
          Filter
        </Button>
      </form>
      <div className="flex flex-wrap items-center gap-2">
        <p className="mr-auto text-sm text-muted-foreground">
          {rows.length} MOFs ·{" "}
          <span className="font-medium">
            Unijoy total {formatQuantity(unijoy)} m²
          </span>{" "}
          · {columns.length} columns · scroll sideways
        </p>
        {canKeyInMof(me.jobRole) && (
          <Button asChild>
            <Link href={`/mofs?${query}&edit=1`}>
              <Pencil aria-hidden data-icon="inline-start" />
              Edit like a spreadsheet
            </Link>
          </Button>
        )}
        {canEditRegister(me.jobRole) && (
          <PasteImportDialog
            title="Paste rows from Excel"
            description="One row per product. An MOF with several products repeats its MOF no. on each row. An MOF already in the register is changed only in the columns you paste."
            kinds={[
              {
                value: "mofs",
                label: "MOFs",
                columns: mofImportFields(
                  columns.some((column) => column.label === "Cost (RM)"),
                  canEnterPayments(me.jobRole),
                ).map((field) => field.label),
              },
            ]}
            preview={previewMofImport}
            save={importMofs}
          />
        )}
        <DownloadCsvButton
          path="/mofs/full/export"
          query={{
            year,
            month,
            stage: filters.stage,
            person: filters.person,
            pay: filters.pay,
          }}
        />
        <CopyListButton text={copyText} />
      </div>
      <FullRegisterTable columns={columns} rows={rows} />
    </>
  );
}
