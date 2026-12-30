import {
  isSupplierPoOverdue,
  SUPPLIER_PO_STATUS_LABEL,
  type SupplierPoStatus,
  supplierPoEta,
} from "@/lib/domain/supplier-po";
import { type CalendarDate, daysBetween } from "@/lib/format/date";

/** Where a PO stands in the three steps of the tracking sheet. */
export function poSteps(status: SupplierPoStatus) {
  if (status === "cancelled") {
    return { ordering: "", production: "", delivery: "" };
  }
  if (status === "pending_order") {
    return { ordering: "Pending", production: "", delivery: "" };
  }
  const ordering = "Ordered";
  if (status === "ordered") return { ordering, production: "", delivery: "" };
  if (status === "in_production") {
    return { ordering, production: "In production", delivery: "" };
  }
  return {
    ordering,
    production: "Completed",
    delivery:
      status === "delivered" ? "Delivered" : SUPPLIER_PO_STATUS_LABEL[status],
  };
}

/** ETA, and how many days past it for goods that have not arrived; null when not late. */
export function poTiming(
  po: { poDate: CalendarDate; leadTimeDays: number; status: SupplierPoStatus },
  today: CalendarDate,
) {
  const eta = supplierPoEta(po.poDate, po.leadTimeDays);
  return {
    eta,
    daysLate: isSupplierPoOverdue(po, today) ? daysBetween(eta, today) : null,
  };
}
