import { DataTable, type DataTableColumn } from "@/components/app/data-table";
import { StatusBadge } from "@/components/app/status-badge";
import { achievedTone } from "@/lib/domain/report-stats";
import { formatRm } from "@/lib/format/money";
import type { SalespersonSales } from "./salesperson-sales-data";

/** "Sales by salesperson": this month and year against each person's yearly target. */
export function SalespersonSalesTable({
  rows,
  monthName,
  year,
  pace,
}: {
  rows: SalespersonSales[];
  monthName: string;
  year: number;
  /** Share of the year gone, 0 to 1. */
  pace: number;
}) {
  return (
    <section className="flex flex-col gap-2">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="font-heading text-base font-medium">
          Sales by salesperson · {year}
        </h2>
        <p className="text-sm text-muted-foreground">
          From registered MOFs, cancelled left out
        </p>
      </div>
      <DataTable
        rows={rows}
        getRowKey={(row) => row.id}
        columns={(
          [
            {
              key: "name",
              header: "Salesperson",
              cell: (row) => <span className="font-medium">{row.name}</span>,
            },
            {
              key: "month",
              header: monthName,
              numeric: true,
              cell: (row) => formatRm(row.month),
            },
            {
              key: "year",
              header: "Year to date",
              numeric: true,
              cell: (row) => formatRm(row.year),
            },
            {
              key: "target",
              header: "Yearly target",
              numeric: true,
              cell: (row) =>
                row.target === null ? "Not set" : formatRm(row.target),
            },
            {
              key: "achieved",
              header: "Achieved",
              numeric: true,
              cell: (row) =>
                row.target === null || row.target <= 0 ? (
                  "–"
                ) : (
                  <StatusBadge tone={achievedTone(row.year, row.target, pace)}>
                    {Math.round((row.year / row.target) * 100)}%
                  </StatusBadge>
                ),
            },
            {
              key: "mofs",
              header: "MOFs",
              numeric: true,
              cell: (row) => row.mofs,
            },
            {
              key: "outstanding",
              header: "Outstanding",
              numeric: true,
              cell: (row) => formatRm(row.outstanding),
            },
          ] satisfies DataTableColumn<SalespersonSales>[]
        ).map((column) => ({ ...column, className: "py-1 text-xs" }))}
      />
    </section>
  );
}
