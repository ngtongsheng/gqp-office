"use server";

import { importMofs, previewMofImport } from "../import-actions";
import { type NewRow, newRowsText } from "./new-rows";

/** Adds the typed rows as new MOFs, all or nothing; the paste import checks and saves them. */
export async function saveNewRows(
  rows: NewRow[],
): Promise<{ error: string | null }> {
  const input = {
    kind: "mofs",
    text: newRowsText(rows),
    onDuplicate: "skip" as const,
  };
  const { error, preview } = await previewMofImport(input);
  if (!preview) return { error };

  const problem = preview.rows
    .map((row, index) => {
      if (row.action === "add") return null;
      const why = row.errors.join(" ") || "That MOF no. is already registered.";
      return `New row ${index + 1}: ${why}`;
    })
    .find((message) => message !== null);
  if (problem) return { error: problem };

  return { error: (await importMofs(input)).error };
}
