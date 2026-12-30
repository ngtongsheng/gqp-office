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
import { canEditRegister, canKeyInMof } from "@/lib/auth/job-role";
import { getTeamDirectory } from "@/lib/auth/team-directory";
import { formatMonth } from "@/lib/format/date";
import { formatQuantity } from "@/lib/format/quantity";
import { importMofs, previewMofImport } from "../import-actions";
import { mofImportFields } from "../mof-import";
import { MofStage, MofStageLabel } from "../schemas";
import { CopyListButton } from "./copy-list-button";
import { cellText, fullTotals } from "./full-register";
import { FullRegisterTable } from "./full-register-table";
import { loadFullRegister } from "./load-full-register";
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
  const [{ filters, month, months, columns, rows }, team] = await Promise.all([
    loadFullRegister(me, params),
    getTeamDirectory(),
  ]);
  const query = new URLSearchParams({
    tab: "full",
    ...(month && { month }),
    ...(filters.stage && { stage: filters.stage }),
    ...(filters.person && { person: filters.person }),
  });
  if (canKeyInMof(me.jobRole) && params.edit === "1") {
    return (
      <SpreadsheetEditor
        {...sheetRows(columns, rows)}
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
        <Select name="stage" defaultValue={filters.stage ?? ALL}>
          <SelectTrigger aria-label="Project stage" className="w-56">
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
                ).map((field) => field.label),
              },
            ]}
            preview={previewMofImport}
            save={importMofs}
          />
        )}
        <DownloadCsvButton
          path="/mofs/full/export"
          query={{ month, stage: filters.stage, person: filters.person }}
        />
        <CopyListButton text={copyText} />
      </div>
      <FullRegisterTable columns={columns} rows={rows} />
    </>
  );
}
