"use client";

import { Plus } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { cn } from "@/lib/utils";
import { isLowMargin } from "../low-margin";
import type { EditableField } from "./cell-edits";
import { liveValue } from "./live-values";
import type { NewField, NewRow } from "./new-rows";
import { saveMofCells } from "./save-cells";
import { saveNewRows } from "./save-new-rows";
import { SheetCell } from "./sheet-cell";

export type SheetColumn = { label: string; field: EditableField | null };

type Option = { value: string; label: string };

export type SheetRow = {
  id: string;
  mofNo: string;
  /** For showing a low margin in red. */
  marginPct: number | null;
  /** Fields this MOF can't take in the sheet. */
  locked: EditableField[];
  /** What each column shows when it can't be typed into. */
  shown: string[];
  /** The saved value of each column that can. */
  values: Partial<Record<EditableField, string>>;
  stages: Option[];
};

type Edits = Record<string, Partial<Record<EditableField, string>>>;

export function SpreadsheetEditor({
  columns,
  rows,
  doneHref,
  choices,
  adding,
}: {
  columns: SheetColumn[];
  rows: SheetRow[];
  doneHref: string;
  /** The drop-down lists of the saved rows. */
  choices: {
    salespersonId: Option[];
    scope: Option[];
    siteStage: Option[];
  };
  /** Null for someone who may change MOFs but not add them here. */
  adding: {
    fields: NewField[];
    choices: Partial<Record<NewField, Option[]>>;
  } | null;
}) {
  const [edits, setEdits] = useState<Edits>({});
  const [added, setAdded] = useState<NewRow[]>([]);
  const [saving, startSaving] = useTransition();
  const router = useRouter();
  const newRows = added.filter((row) => Object.values(row).some(Boolean));
  const changed =
    newRows.length +
    Object.values(edits).reduce(
      (total, cells) => total + Object.keys(cells).length,
      0,
    );

  useEffect(() => {
    if (!changed) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [changed]);

  function type(row: SheetRow, field: EditableField, value: string) {
    setEdits((current) => {
      const cells = { ...current[row.id], [field]: value };
      if (value === (row.values[field] ?? "")) delete cells[field];
      const next = { ...current, [row.id]: cells };
      if (Object.keys(cells).length === 0) delete next[row.id];
      return next;
    });
  }

  function typeNew(index: number, field: NewField, value: string) {
    setAdded((current) =>
      current.map((row, i) => (i === index ? { ...row, [field]: value } : row)),
    );
  }

  /** A lower amount received drops the payments keyed before, so ask first. */
  function confirmedReplacements() {
    const lowered = rows.filter((row) => {
      const typed = edits[row.id]?.received;
      return (
        typed !== undefined && Number(typed) < Number(row.values.received ?? 0)
      );
    });
    return (
      lowered.length === 0 ||
      window.confirm(
        `This replaces the payments keyed before for ${lowered
          .map((row) => row.mofNo)
          .join(", ")} with the amount you typed. Continue?`,
      )
    );
  }

  function save() {
    if (!confirmedReplacements()) return;
    startSaving(async () => {
      if (newRows.length > 0) {
        const { error } = await saveNewRows(newRows);
        if (error) {
          toast.error(error);
          return;
        }
        setAdded([]);
        router.refresh();
      }
      if (Object.keys(edits).length > 0) {
        const result = await saveMofCells(
          Object.entries(edits).map(([id, cells]) => ({ id, ...cells })),
        );
        if (result.error) {
          toast.error(result.error);
          return;
        }
        for (const warning of result.warnings ?? []) toast.warning(warning);
        setEdits({});
        router.refresh();
      }
      toast.success("Saved.");
    });
  }

  return (
    <>
      <div className="flex flex-wrap items-center gap-2">
        <p className="mr-auto text-sm text-muted-foreground">
          Type in the white cells. Enter or the arrow keys move down and up.
        </p>
        {adding && (
          <Button
            type="button"
            variant="outline"
            onClick={() => setAdded((current) => [...current, {}])}
          >
            <Plus aria-hidden data-icon="inline-start" />
            Add row
          </Button>
        )}
        <Button type="button" onClick={save} disabled={!changed || saving}>
          {saving ? "Saving…" : `Save changes (${changed})`}
        </Button>
        <Button asChild variant="outline">
          <Link href={doneHref}>{changed ? "Cancel" : "Done"}</Link>
        </Button>
      </div>
      <div className="overflow-hidden rounded-xl border bg-card *:data-[slot=table-container]:max-h-[70dvh]">
        <Table className="text-xs">
          <TableHeader className="sticky top-0 z-20 bg-sunk">
            <TableRow className="hover:bg-transparent">
              {columns.map((column, index) => (
                <TableHead
                  key={column.label}
                  className={cn(
                    "h-9 px-2 text-[11px] font-semibold tracking-wider whitespace-nowrap text-muted-foreground uppercase",
                    index === 0 && "sticky left-0 z-10 border-r bg-sunk",
                  )}
                >
                  {column.label}
                </TableHead>
              ))}
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((row, rowIndex) => (
              <TableRow key={row.id} className="hover:bg-transparent">
                {columns.map((column, index) => {
                  const { label } = column;
                  const field =
                    column.field && !row.locked.includes(column.field)
                      ? column.field
                      : null;
                  const typed = field ? edits[row.id]?.[field] : undefined;
                  return (
                    <TableCell
                      key={label}
                      className={cn(
                        "whitespace-nowrap",
                        field ? "border-x p-0" : "bg-sunk px-2 py-1",
                        label.startsWith("Margin") &&
                          isLowMargin(row.marginPct) &&
                          "text-bad",
                        typed !== undefined && "bg-warn/10",
                        index === 0 &&
                          "sticky left-0 z-10 border-r bg-card font-mono font-medium",
                      )}
                    >
                      {field === null ? (
                        (liveValue(label, row.values, edits[row.id]) ??
                        row.shown[index])
                      ) : (
                        <SheetCell
                          field={field}
                          label={`${label}, ${row.shown[0]}`}
                          rowIndex={rowIndex}
                          value={typed ?? row.values[field] ?? ""}
                          options={
                            field === "stage"
                              ? row.stages
                              : field === "salespersonId" ||
                                  field === "scope" ||
                                  field === "siteStage"
                                ? choices[field]
                                : undefined
                          }
                          onChange={(value) => type(row, field, value)}
                        />
                      )}
                    </TableCell>
                  );
                })}
              </TableRow>
            ))}
            {added.map((row, addedIndex) => (
              // New rows are only ever appended, so their position names them.
              // biome-ignore lint/suspicious/noArrayIndexKey: see above
              <TableRow key={addedIndex} className="hover:bg-transparent">
                {columns.map(({ label, field }, index) => {
                  const newField: NewField | undefined = field ?? undefined;
                  const typeable =
                    newField && adding?.fields.includes(newField);
                  return (
                    <TableCell
                      key={label}
                      className={cn(
                        typeable ? "border-x p-0" : "bg-sunk",
                        index === 0 && "sticky left-0 z-10 border-r bg-card",
                      )}
                    >
                      {typeable && (
                        <SheetCell
                          field={newField}
                          label={`${label}, new row ${addedIndex + 1}`}
                          rowIndex={rows.length + addedIndex}
                          value={row[newField as keyof NewRow] ?? ""}
                          options={adding?.choices[newField]}
                          onChange={(value) =>
                            typeNew(addedIndex, newField, value)
                          }
                        />
                      )}
                    </TableCell>
                  );
                })}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </>
  );
}
