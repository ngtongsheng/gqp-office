import type { NextRequest } from "next/server";
import { requirePage } from "@/lib/auth/require-page";
import { csvResponse } from "@/lib/format/csv-response";
import { formatDate, todayMyt } from "@/lib/format/date";
import { loadRegister } from "../mof-data";
import {
  filterMofs,
  parseMofFilters,
  seesOnlyOwnMofs,
  visibleMofs,
} from "../mof-filters";
import { MofStageLabel } from "../schemas";
import {
  inMonth,
  inYear,
  loadSummary,
  parseSummaryMonth,
  parseSummaryYear,
} from "../summary/summary-data";

/** The MOF register as CSV: same rows as the page for this person and these filters. No costs. */
export async function GET(request: NextRequest) {
  const me = await requirePage("mof");
  const filters = parseMofFilters(
    Object.fromEntries(request.nextUrl.searchParams),
  );
  const all = await loadRegister();
  const thisYear = Number(todayMyt().slice(0, 4));
  const year = parseSummaryYear(
    request.nextUrl.searchParams.get("year") ?? undefined,
    [
      ...new Set([
        thisYear,
        ...all.map((row) => Number(row.loaDate.slice(0, 4))),
      ]),
    ],
  );
  const month = parseSummaryMonth(
    request.nextUrl.searchParams.get("month") ?? undefined,
  );
  // These rows carry no money, so the Payment filter is answered by the summary's rows.
  const paid = filters.pay
    ? new Set(
        filterMofs(await loadSummary(false), { pay: filters.pay }).map(
          (row) => row.id,
        ),
      )
    : null;
  const rows = visibleMofs(
    inMonth(inYear(all, year), month),
    me,
    filters,
  ).filter((row) => !paid || paid.has(row.id));

  return csvResponse(
    seesOnlyOwnMofs(me.jobRole) ? "my-sales" : "mof-register",
    [
      "MOF no.",
      "MOF Date",
      "Salesperson",
      "Company",
      "Project",
      "Order total (RM)",
      "Delivery",
      "Stage",
      "Checks done (of 3)",
      "No supplier PO",
      "Latest update",
    ],
    rows.map((row) => [
      row.mofNo,
      formatDate(row.loaDate),
      row.people,
      row.companyName,
      row.projectName,
      row.total,
      row.deliveryDate ? formatDate(row.deliveryDate) : null,
      MofStageLabel[row.stage],
      row.ticks,
      row.missingSupplierPo ? "Yes" : "No",
      row.latestUpdate,
    ]),
  );
}
