import { formatRm } from "@/lib/format/money";
import { formatQuantity } from "@/lib/format/quantity";
import type { SummaryTotals } from "./summary/summary-data";

export const percent = (value: number | null) =>
  value === null ? "–" : `${value.toFixed(1)}%`;

/** The boxes above the register, only for a person who may see cost. */
export function RegisterTotals({
  totals,
  unijoy,
}: {
  totals: SummaryTotals;
  unijoy: { year: number; m2: number; target: number | null };
}) {
  return (
    <dl className="grid grid-cols-2 gap-2 sm:auto-cols-fr sm:grid-flow-col sm:grid-cols-none">
      <Figure label="Invoiced" value={formatRm(totals.invoice)} />
      <Figure label="Cost" value={formatRm(totals.cost)} bad />
      <Figure
        label="Margin"
        value={formatRm(totals.margin)}
        note={percent(totals.marginPct)}
      />
      <Figure
        label="Received / outstanding"
        value={`${formatRm(totals.received)} /`}
        note={formatRm(totals.balance)}
      />
      <Figure
        label={`Unijoy ${unijoy.year} (m²)`}
        value={`${formatQuantity(unijoy.m2)} / ${
          unijoy.target === null ? "–" : formatQuantity(unijoy.target)
        }`}
        note={
          unijoy.target === null
            ? "Target not set"
            : percent((unijoy.m2 / unijoy.target) * 100)
        }
      />
    </dl>
  );
}

function Figure({
  label,
  value,
  note,
  bad,
}: {
  label: string;
  value: string;
  note?: string;
  bad?: boolean;
}) {
  return (
    <div className={`rounded-lg border bg-card p-2 ${bad ? "text-bad" : ""}`}>
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="font-mono text-xs font-medium tabular-nums">{value}</dd>
      {note && <dd className="font-mono text-xs tabular-nums">{note}</dd>}
    </div>
  );
}
