import { DataTable } from "@/components/app/data-table";

/** A small figures table: the first column is the name, the rest are numbers. */
export function ShareTable({
  headings,
  rows,
}: {
  headings: string[];
  rows: (string | number)[][];
}) {
  return (
    <DataTable
      rows={rows}
      getRowKey={(row) => String(row[0])}
      empty={null}
      columns={headings.map((header, index) => ({
        key: header,
        header,
        numeric: index > 0,
        cell: (row: (string | number)[]) => row[index],
      }))}
    />
  );
}
