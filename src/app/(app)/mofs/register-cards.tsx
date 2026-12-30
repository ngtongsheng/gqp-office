import { formatRm } from "@/lib/format/money";
import { StatTile } from "../dashboard/dashboard-parts";

export const percent = (value: number | null) =>
  value === null ? "–" : `${value.toFixed(1)}%`;

type Total = { count: number; value: number };

/** The four boxes above the register: this month and year, whatever the list is filtered to. */
export function RegisterCards({
  month,
  year,
  balance,
  marginPct,
}: {
  month: Total;
  year: Total;
  balance: number;
  marginPct: number | null;
}) {
  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
      <StatTile
        label="New MOFs this month"
        value={month.count}
        note={formatRm(month.value)}
      />
      <StatTile
        label="Year-to-date sales"
        value={formatRm(year.value)}
        note={`${year.count} MOFs`}
      />
      <StatTile
        label="Balance not yet received"
        value={formatRm(balance)}
        note="From Collection"
      />
      <StatTile
        label="Average margin (YTD)"
        value={percent(marginPct)}
        note="MOFs with cost keyed in"
      />
    </div>
  );
}
