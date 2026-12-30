import Link from "next/link";
import type { LogEntry } from "./monthly-log-entries";
import { PrintButton } from "./print-button";

type MonthlyLogProps = {
  name: string;
  month: string;
  entries: readonly LogEntry[];
};

/** The Monthly list tab: one person's month as a numbered log that prints on its own. */
export function MonthlyLog({ name, month, entries }: MonthlyLogProps) {
  return (
    <section className="flex flex-col gap-2 rounded-xl border bg-card p-4 text-sm print:border-0 print:p-0 print:text-xs">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-heading text-base font-medium">
          {name} · {month}
        </h2>
        <PrintButton />
      </div>
      <table className="w-full table-fixed text-left leading-snug">
        <thead className="text-muted-foreground">
          <tr>
            <th className="w-10 py-1 font-normal">No.</th>
            <th className="w-20 font-normal">Date</th>
            <th className="w-2/5 font-normal">Company / customer</th>
            <th className="font-normal">Purpose</th>
          </tr>
        </thead>
        <tbody>
          {entries.map((entry, index) => (
            <tr
              key={entry.id}
              className="break-inside-avoid border-t align-top"
            >
              <td className="py-1.5 print:py-0.5">{index + 1}.</td>
              <td className="py-1.5 font-mono tabular-nums print:py-0.5">
                {entry.date}
              </td>
              <td className="py-1.5 pr-2 print:py-0.5">
                <Link
                  href={`/customers/${entry.contactId}`}
                  className="font-medium hover:underline"
                >
                  {entry.company}
                </Link>
                <div className="text-muted-foreground">{entry.customer}</div>
              </td>
              <td className="py-1.5 print:py-0.5">{entry.purpose}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="text-muted-foreground">
        {entries.length === 0
          ? "No appointments this month."
          : `${entries.length} ${entries.length === 1 ? "entry" : "entries"} this month`}
      </p>
    </section>
  );
}
