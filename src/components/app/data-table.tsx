import { Fragment, type ReactNode } from "react";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { cn } from "@/lib/utils";

export type DataTableColumn<Row> = {
  key: string;
  header: ReactNode;
  cell: (row: Row) => ReactNode;
  /** Right-aligned, monospace, tabular figures. For money, quantities, dates. */
  numeric?: boolean;
  /** Extra classes for the header and every cell, e.g. "max-sm:hidden" to drop a column on phones. */
  className?: string;
};

type DataTableProps<Row> = {
  columns: DataTableColumn<Row>[];
  rows: Row[];
  getRowKey: (row: Row) => string;
  /** Shown instead of the table when there are no rows, usually an EmptyState. */
  empty?: ReactNode;
  /** Extra classes for one row, e.g. a tint for a row that needs attention. */
  rowClassName?: (row: Row) => string | undefined;
  /** For long lists: the headings stay on top while the rows scroll under them. */
  stickyHeader?: boolean;
  /** A heading row wherever the key changes; rows of one group must already sit together. */
  groupBy?: { key: (row: Row) => string; header: (row: Row) => ReactNode };
};

export function DataTable<Row>({
  columns,
  rows,
  getRowKey,
  empty,
  rowClassName,
  stickyHeader,
  groupBy,
}: DataTableProps<Row>) {
  if (rows.length === 0 && empty) {
    return <div className="rounded-xl border bg-card">{empty}</div>;
  }

  return (
    <div
      className={cn(
        "overflow-hidden rounded-xl border bg-card",
        stickyHeader && "*:data-[slot=table-container]:max-h-[70dvh]",
      )}
    >
      <Table>
        <TableHeader
          className={cn("bg-sunk", stickyHeader && "sticky top-0 z-10")}
        >
          <TableRow className="hover:bg-transparent">
            {columns.map((column) => (
              <TableHead
                key={column.key}
                className={cn(
                  "h-9 px-3.5 text-[11px] font-semibold tracking-wider whitespace-nowrap text-muted-foreground uppercase",
                  column.numeric && "text-right",
                  column.className,
                )}
              >
                {column.header}
              </TableHead>
            ))}
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map((row, index) => (
            <Fragment key={getRowKey(row)}>
              {groupBy &&
                (index === 0 ||
                  groupBy.key(rows[index - 1] as Row) !== groupBy.key(row)) && (
                  <TableRow className="bg-sunk hover:bg-sunk">
                    <TableCell colSpan={columns.length} className="px-3.5 py-2">
                      {groupBy.header(row)}
                    </TableCell>
                  </TableRow>
                )}
              <TableRow className={cn("hover:bg-sunk", rowClassName?.(row))}>
                {columns.map((column) => (
                  <TableCell
                    key={column.key}
                    className={cn(
                      "px-3.5 py-2.5",
                      column.numeric &&
                        "text-right font-mono whitespace-nowrap tabular-nums",
                      column.className,
                    )}
                  >
                    {column.cell(row)}
                  </TableCell>
                ))}
              </TableRow>
            </Fragment>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}
