import { Package } from "lucide-react";
import Link from "next/link";
import { DataTable, type DataTableColumn } from "@/components/app/data-table";
import { EmptyState } from "@/components/app/empty-state";
import { StatusBadge } from "@/components/app/status-badge";
import {
  SUPPLIER_PO_STATUS_LABEL,
  SUPPLIER_PO_STATUS_TONE,
} from "@/lib/domain/supplier-po";
import { formatDate } from "@/lib/format/date";
import { formatQuantity } from "@/lib/format/quantity";
import { loadPoTracking } from "./po-data";

/** The PO tracking tab: one row per supplier PO. */
export async function PoTrackingView() {
  const rows = await loadPoTracking();
  const late = rows.filter((row) => row.daysLate !== null).length;

  return (
    <>
      <p className="text-sm text-muted-foreground">
        {rows.length} POs · <span className="font-medium">{late} late</span>.
        Change a PO's status or remarks inside its MOF.
      </p>
      <DataTable
        rows={rows}
        getRowKey={(row) => row.id}
        stickyHeader
        empty={
          <EmptyState
            icon={Package}
            title="No supplier POs yet"
            description="Add a supplier PO inside an MOF and it shows here."
          />
        }
        columns={(
          [
            {
              key: "mof",
              header: "MOF no.",
              cell: (row) => (
                <Link
                  href={`/mofs/${row.mofId}`}
                  className="font-mono font-medium whitespace-nowrap hover:underline"
                >
                  {row.mofNo}
                </Link>
              ),
            },
            { key: "po", header: "PO/Inv no.", cell: (row) => row.poNo },
            { key: "company", header: "Company", cell: (row) => row.company },
            { key: "project", header: "Project", cell: (row) => row.project },
            {
              key: "salesperson",
              header: "Salesperson",
              cell: (row) => row.salesperson,
            },
            {
              key: "supplier",
              header: "Supplier",
              cell: (row) => row.supplier,
            },
            { key: "origin", header: "Origin", cell: (row) => row.origin },
            {
              key: "unijoy",
              header: "Unijoy m²",
              numeric: true,
              cell: (row) => (row.unijoyM2 ? formatQuantity(row.unijoyM2) : ""),
            },
            {
              key: "poDate",
              header: "PO date",
              cell: (row) => formatDate(row.poDate),
            },
            { key: "eta", header: "ETA", cell: (row) => formatDate(row.eta) },
            {
              key: "ordering",
              header: "Ordering",
              cell: (row) => row.ordering,
            },
            {
              key: "production",
              header: "Production",
              cell: (row) => row.production,
            },
            {
              key: "delivery",
              header: "Delivery",
              cell: (row) => row.delivery,
            },
            {
              key: "status",
              header: "Current status",
              cell: (row) => (
                <StatusBadge tone={SUPPLIER_PO_STATUS_TONE[row.status]}>
                  {SUPPLIER_PO_STATUS_LABEL[row.status]}
                </StatusBadge>
              ),
            },
            {
              key: "late",
              header: "Days late",
              numeric: true,
              cell: (row) => (
                <span className="font-medium text-bad">{row.daysLate}</span>
              ),
            },
            { key: "remarks", header: "Remarks", cell: (row) => row.remarks },
          ] satisfies DataTableColumn<
            Awaited<ReturnType<typeof loadPoTracking>>[number]
          >[]
        ).map((column) => ({
          ...column,
          className: "py-1.5 text-xs whitespace-nowrap",
        }))}
      />
    </>
  );
}
