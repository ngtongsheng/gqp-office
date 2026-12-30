import type { Profile } from "@/lib/auth/current-profile";
import { canSeeRegisterMargin, isManager } from "@/lib/auth/job-role";
import { seesMofCost } from "@/lib/auth/page-access";
import { parseMofFilters, visibleMofs } from "../mof-filters";
import { loadSummary } from "../summary/summary-data";
import { fullColumns, parseFullMonth } from "./full-register";

/** The Full register for this person and these filters; the page and the CSV file share it. */
export async function loadFullRegister(
  me: Profile,
  params: Record<string, string | string[] | undefined>,
) {
  const seesCost = await seesMofCost(me);
  // As the database allows: managers and Purchasing read everyone's payments.
  const seesPayments = isManager(me.jobRole) || me.jobRole === "support";
  const all = await loadSummary(seesCost);
  const filters = parseMofFilters(params);
  const month = parseFullMonth(params.month);
  return {
    filters,
    month,
    months: [...new Set(all.map((row) => row.loaDate.slice(0, 7)))]
      .sort()
      .reverse(),
    columns: fullColumns({
      seesCost,
      seesMargin: canSeeRegisterMargin(me.jobRole),
      seesPayments,
    }),
    rows: visibleMofs(
      month ? all.filter((row) => row.loaDate.startsWith(month)) : all,
      me,
      filters,
    ),
  };
}
