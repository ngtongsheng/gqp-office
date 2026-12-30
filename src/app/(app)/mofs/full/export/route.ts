import { redirect } from "next/navigation";
import type { NextRequest } from "next/server";
import { requirePage } from "@/lib/auth/require-page";
import { csvResponse } from "@/lib/format/csv-response";
import { seesOnlyOwnMofs } from "../../mof-filters";
import { cellText } from "../full-register";
import { loadFullRegister } from "../load-full-register";

/** The Full register as a CSV file for Excel: the columns and rows the person sees. */
export async function GET(request: NextRequest) {
  const me = await requirePage("mof");
  if (seesOnlyOwnMofs(me.jobRole)) redirect("/not-allowed");
  const { columns, rows } = await loadFullRegister(
    me,
    Object.fromEntries(request.nextUrl.searchParams),
  );
  return csvResponse(
    "mof-full-register",
    columns.map((column) => column.label),
    rows.map((row) =>
      columns.map(({ kind, value }) => cellText(kind, value(row))),
    ),
  );
}
