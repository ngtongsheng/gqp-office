/** One line of the "Add several people" table. */
export type PersonRow = { name: string; mobile: string; title: string };

export const PERSON_COLUMNS = ["name", "mobile", "title"] as const;

export const blankPerson = (): PersonRow => ({
  name: "",
  mobile: "",
  title: "",
});

export const isBlankPerson = (row: PersonRow) =>
  PERSON_COLUMNS.every((column) => row[column].trim() === "");

/**
 * The table after cells copied from a spreadsheet are pasted into one box:
 * tabs move right, lines move down, and rows are added as needed. Text past
 * the last column is left out.
 */
export function pasteCells(
  rows: readonly PersonRow[],
  startRow: number,
  startColumn: number,
  text: string,
): PersonRow[] {
  const next = rows.map((row) => ({ ...row }));
  const lines = text.replace(/\r\n?/g, "\n").replace(/\n+$/, "").split("\n");
  lines.forEach((line, lineIndex) => {
    const rowIndex = startRow + lineIndex;
    while (next.length <= rowIndex) next.push(blankPerson());
    const row = next[rowIndex] as PersonRow;
    line.split("\t").forEach((cell, cellIndex) => {
      const column = PERSON_COLUMNS[startColumn + cellIndex];
      if (column) row[column] = cell.trim();
    });
  });
  return next;
}
