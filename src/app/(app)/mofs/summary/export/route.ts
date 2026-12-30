import { redirect } from "next/navigation";
import type { NextRequest } from "next/server";
import { canSeeRegisterMargin } from "@/lib/auth/job-role";
import { seesMofCost } from "@/lib/auth/page-access";
import { requirePage } from "@/lib/auth/require-page";
import { csvResponse } from "@/lib/format/csv-response";
import { formatDate, todayMyt } from "@/lib/format/date";
import { filterMofs, parseMofFilters } from "../../mof-filters";
import { JobScopeLabel, MofStageLabel } from "../../schemas";
import {
  inMonth,
  inYear,
  loadSummary,
  parseSummaryMonth,
  parseSummaryYear,
  paymentCheckedText,
  summaryYears,
} from "../summary-data";

/** The MOF summary as CSV: the same rows as the page for these filters. Cost and margin included. */
export async function GET(request: NextRequest) {
  const me = await requirePage("mof");
  if (!(await seesMofCost(me))) redirect("/not-allowed");
  const showsMargin = canSeeRegisterMargin(me.jobRole);

  const params = Object.fromEntries(request.nextUrl.searchParams);
  const filters = parseMofFilters(params);
  const all = await loadSummary(true);
  const thisYear = Number(todayMyt().slice(0, 4));
  const year = parseSummaryYear(params.year, summaryYears(all, thisYear));
  const rows = filterMofs(
    inMonth(inYear(all, year), parseSummaryMonth(params.month)),
    filters,
  );

  return csvResponse(
    "mof-summary",
    [
      "MOF no.",
      "Company",
      "Project",
      "Salesperson",
      "Customer contact",
      "Invoice email to",
      "Job scope",
      "Product",
      "Installer",
      "Invoice (RM)",
      "Received (RM)",
      "Balance (RM)",
      "Received %",
      "Retention %",
      "Invoice no.",
      "Invoice date",
      "Days outstanding",
      "Cost (RM)",
      "Margin (RM)",
      "Margin %",
      "Total m2",
      "Payment checked",
      "Delivery",
      "Stage",
      "MOF Date",
      "Checks done (of 3)",
      "No supplier PO",
      "Latest update",
    ],
    rows.map((row) => [
      row.mofNo,
      row.companyName,
      row.projectName,
      row.people,
      row.customerContact,
      row.accountsContact,
      JobScopeLabel[row.scope],
      row.products,
      row.installer,
      row.invoice,
      row.received,
      row.balance,
      row.receivedPct,
      row.retentionPct,
      row.invoiceNo,
      row.invoiceDate ? formatDate(row.invoiceDate) : null,
      row.daysOutstanding,
      row.cost,
      showsMargin ? (row.margin?.margin ?? null) : null,
      showsMargin ? (row.margin?.marginPct ?? null) : null,
      row.areaM2,
      paymentCheckedText(row),
      row.deliveryDate ? formatDate(row.deliveryDate) : null,
      MofStageLabel[row.stage],
      formatDate(row.loaDate),
      row.ticks,
      row.missingSupplierPo ? "Yes" : "No",
      row.latestUpdate,
    ]),
  );
}
