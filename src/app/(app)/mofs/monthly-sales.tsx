import { DataTable, type DataTableColumn } from "@/components/app/data-table";
import { formatRm } from "@/lib/format/money";
import type { MonthlySales } from "./salesperson-sales-data";
import { MONTHS } from "./summary/summary-data";

const amount = (value: number) =>
  value === 0 ? "–" : formatRm(value).replace(/^RM\s|\.00$/g, "");

/** "Sales by month": each salesperson across the year, then everyone. */
export function MonthlySalesTable({
  rows,
  year,
}: {
  rows: MonthlySales[];
  year: number;
}) {
  return (
    <section className="flex flex-col gap-2">
      <h2 className="font-heading text-base font-medium">
        Sales by month · {year} (RM)
      </h2>
      <DataTable
        rows={rows}
        getRowKey={(row) => row.id}
        rowClassName={(row) =>
          row.id === "all" ? "bg-sunk font-medium" : undefined
        }
        columns={[
          {
            key: "name",
            header: "Salesperson",
            cell: (row: MonthlySales) => row.name,
          },
          ...MONTHS.map(
            (month, index): DataTableColumn<MonthlySales> => ({
              key: month,
              header: month.slice(0, 3),
              numeric: true,
              cell: (row) => amount(row.months[index]),
            }),
          ),
          {
            key: "total",
            header: "Total",
            numeric: true,
            cell: (row: MonthlySales) => amount(row.total),
          },
        ].map((column) => ({ ...column, className: "px-2 py-1 text-xs" }))}
      />
    </section>
  );
}
