"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { type KeyboardEvent, useEffect, useState, useTransition } from "react";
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
import type { EditableField } from "./cell-edits";
import { saveMofCells } from "./save-cells";

export type SheetColumn = { label: string; field: EditableField | null };

export type SheetRow = {
  id: string;
  /** What each column shows when it can't be typed into. */
  shown: string[];
  /** The saved value of each column that can. */
  values: Partial<Record<EditableField, string>>;
  stages: { value: string; label: string }[];
};

type Edits = Record<string, Partial<Record<EditableField, string>>>;

const INPUT: Partial<Record<EditableField, string>> = {
  deliveryDate: "date",
  cost: "number",
  retentionPct: "number",
};

const cellClass =
  "h-8 w-full min-w-28 bg-transparent px-2 text-xs outline-none focus:bg-card focus:ring-2 focus:ring-ring";

/** Enter and the up and down arrows move to the same column of the next row, as in Excel. */
function moveRow(event: KeyboardEvent<HTMLElement>) {
  const step =
    event.key === "ArrowUp"
      ? -1
      : ["ArrowDown", "Enter"].includes(event.key)
        ? 1
        : 0;
  if (!step) return;
  event.preventDefault();
  const { field, row } = event.currentTarget.dataset;
  document
    .querySelector<HTMLElement>(
      `[data-field="${field}"][data-row="${Number(row) + step}"]`,
    )
    ?.focus();
}

export function SpreadsheetEditor({
  columns,
  rows,
  doneHref,
}: {
  columns: SheetColumn[];
  rows: SheetRow[];
  doneHref: string;
}) {
  const [edits, setEdits] = useState<Edits>({});
  const [saving, startSaving] = useTransition();
  const router = useRouter();
  const changed = Object.values(edits).reduce(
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

  function save() {
    startSaving(async () => {
      const result = await saveMofCells(
        Object.entries(edits).map(([id, cells]) => ({ id, ...cells })),
      );
      if (result.error) {
        toast.error(result.error);
        return;
      }
      for (const warning of result.warnings ?? []) toast.warning(warning);
      toast.success("Saved.");
      setEdits({});
      router.refresh();
    });
  }

  return (
    <>
      <div className="flex flex-wrap items-center gap-2">
        <p className="mr-auto text-sm text-muted-foreground">
          Type in the white cells. Enter or the arrow keys move down and up.
        </p>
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
                {columns.map(({ label, field }, index) => {
                  const typed = field ? edits[row.id]?.[field] : undefined;
                  const value =
                    typed ?? (field ? (row.values[field] ?? "") : "");
                  const shared = {
                    "aria-label": `${label}, ${row.shown[0]}`,
                    "data-field": field ?? undefined,
                    "data-row": rowIndex,
                  };
                  return (
                    <TableCell
                      key={label}
                      className={cn(
                        "whitespace-nowrap",
                        field ? "border-x p-0" : "bg-sunk px-2 py-1",
                        typed !== undefined && "bg-warn/10",
                        index === 0 &&
                          "sticky left-0 z-10 border-r font-mono font-medium",
                      )}
                    >
                      {field === null ? (
                        row.shown[index]
                      ) : field === "stage" ? (
                        <select
                          {...shared}
                          className={cellClass}
                          value={value}
                          disabled={row.stages.length < 2}
                          onChange={(e) => type(row, field, e.target.value)}
                        >
                          {row.stages.map((stage) => (
                            <option key={stage.value} value={stage.value}>
                              {stage.label}
                            </option>
                          ))}
                        </select>
                      ) : (
                        <input
                          {...shared}
                          type={INPUT[field] ?? "text"}
                          step="any"
                          className={cn(
                            cellClass,
                            field === "latestUpdate" && "min-w-64",
                          )}
                          value={value}
                          onChange={(e) => type(row, field, e.target.value)}
                          onKeyDown={moveRow}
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
