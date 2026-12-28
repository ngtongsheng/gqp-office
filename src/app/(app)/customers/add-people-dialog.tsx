"use client";

import { Plus, Users } from "lucide-react";
import { type ClipboardEvent, useRef, useState, useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { saveContact } from "./actions";
import {
  blankPerson,
  isBlankPerson,
  PERSON_COLUMNS,
  type PersonRow,
  pasteCells,
} from "./people-rows";

const HEADINGS: Record<(typeof PERSON_COLUMNS)[number], string> = {
  name: "Name",
  mobile: "Mobile",
  title: "Position",
};
const STARTING_ROWS = 5;

type Line = PersonRow & { key: number; problem: string | null };

/** Keys in several people of one company at once, typed or pasted from a sheet. */
export function AddPeopleDialog({ companyId }: { companyId: string }) {
  const [open, setOpen] = useState(false);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button size="sm" variant="outline">
          <Users data-icon="inline-start" />
          Add several people
        </Button>
      </DialogTrigger>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-3xl">
        <DialogHeader>
          <DialogTitle>Add several people</DialogTitle>
          <DialogDescription>
            One person per row. You can copy name, mobile and position from
            Excel and paste into the first box.
          </DialogDescription>
        </DialogHeader>
        <PeopleTable companyId={companyId} onDone={() => setOpen(false)} />
      </DialogContent>
    </Dialog>
  );
}

function PeopleTable({
  companyId,
  onDone,
}: {
  companyId: string;
  onDone: () => void;
}) {
  const nextKey = useRef(0);
  const line = (row: PersonRow): Line => ({
    ...row,
    key: nextKey.current++,
    problem: null,
  });
  const [lines, setLines] = useState<Line[]>(() =>
    Array.from({ length: STARTING_ROWS }, () => line(blankPerson())),
  );
  const [pending, startTransition] = useTransition();

  const change = (key: number, fields: Partial<Line>) =>
    setLines((current) =>
      current.map((row) =>
        row.key === key ? { ...row, problem: null, ...fields } : row,
      ),
    );

  function paste(
    event: ClipboardEvent<HTMLInputElement>,
    rowIndex: number,
    columnIndex: number,
  ) {
    const text = event.clipboardData.getData("text");
    // A single value pastes into its box as usual.
    if (!/[\t\n]/.test(text.trim())) return;
    event.preventDefault();
    setLines((current) =>
      pasteCells(current, rowIndex, columnIndex, text).map((row, index) => {
        const before = current[index];
        return before ? { ...before, ...row, problem: null } : line(row);
      }),
    );
  }

  /** Saves row by row; a row that cannot be saved stays with the reason. */
  function save() {
    const filled = lines.filter((row) => !isBlankPerson(row));
    if (filled.length === 0) return;
    startTransition(async () => {
      const left: Line[] = [];
      for (const row of filled) {
        const formData = new FormData();
        formData.set("companyId", companyId);
        formData.set("accountType", "own");
        for (const column of PERSON_COLUMNS) formData.set(column, row[column]);
        const result = await saveContact(formData);
        const problem = result.duplicate
          ? `This mobile is already saved for ${result.duplicate.name} (${result.duplicate.companyName}).`
          : result.error;
        if (problem) left.push({ ...row, problem });
      }
      const added = filled.length - left.length;
      if (added > 0) {
        toast.success(
          added === 1 ? "1 person added." : `${added} people added.`,
        );
      }
      if (left.length === 0) onDone();
      else setLines(left);
    });
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-col gap-2">
        <div className="grid grid-cols-3 gap-2 text-sm text-muted-foreground">
          {PERSON_COLUMNS.map((column) => (
            <span key={column}>{HEADINGS[column]}</span>
          ))}
        </div>
        {lines.map((row, rowIndex) => (
          <div key={row.key}>
            <div className="grid grid-cols-3 gap-2">
              {PERSON_COLUMNS.map((column, columnIndex) => (
                <Input
                  key={column}
                  aria-label={`${HEADINGS[column]}, row ${rowIndex + 1}`}
                  inputMode={column === "mobile" ? "tel" : undefined}
                  value={row[column]}
                  disabled={pending}
                  onChange={(event) =>
                    change(row.key, { [column]: event.target.value })
                  }
                  onPaste={(event) => paste(event, rowIndex, columnIndex)}
                />
              ))}
            </div>
            {row.problem && (
              <p className="mt-1 text-xs text-bad">{row.problem}</p>
            )}
          </div>
        ))}
      </div>
      <div className="flex justify-between gap-2">
        <Button
          type="button"
          variant="outline"
          disabled={pending}
          onClick={() =>
            setLines((current) => [...current, line(blankPerson())])
          }
        >
          <Plus data-icon="inline-start" />
          Add row
        </Button>
        <Button
          type="button"
          onClick={save}
          disabled={pending || lines.every(isBlankPerson)}
        >
          {pending ? "Saving..." : "Save all"}
        </Button>
      </div>
    </div>
  );
}
