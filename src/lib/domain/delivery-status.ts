import type { StatusTone } from "@/components/app/status-badge";

export const JOB_TYPES = [
  "installation",
  "delivery",
  "site_measurement",
] as const;
export type JobType = (typeof JOB_TYPES)[number];

export const JOB_TYPE_LABEL: Record<JobType, string> = {
  installation: "Installation",
  delivery: "Delivery",
  site_measurement: "Site measurement",
};

export const JOB_STATUSES = [
  "scheduled",
  "in_progress",
  "done",
  "postponed",
] as const;
export type JobStatus = (typeof JOB_STATUSES)[number];

export const JOB_STATUS_LABEL: Record<JobStatus, string> = {
  scheduled: "Scheduled",
  in_progress: "In progress",
  done: "Done",
  postponed: "Postponed",
};

export const JOB_STATUS_TONE: Record<JobStatus, StatusTone> = {
  scheduled: "info",
  in_progress: "warn",
  done: "good",
  postponed: "neutral",
};

/** Who delivers. Free text in the database; these are the usual ones offered as suggestions. */
export const TRANSPORTERS = [
  "Best Link",
  "CK",
  "CNB",
  "Carmen",
  "Erwan",
  "FP",
  "Lalamove",
  "Leong",
  "Own Collect",
  "WCD",
] as const;

/** The 4-digit running number Zoho prints on a DO. */
export const isDoRunningNo = (value: string): boolean => /^\d{4}$/.test(value);

/** The full DO number as printed in Zoho: the MOF number followed by the running number. */
export const deliveryOrderNumber = (
  mofNo: string,
  runningNo: string | null,
): string | null => (runningNo ? `${mofNo}${runningNo}` : null);

export type DeliveryStatus = "not_delivered" | "scheduled" | "partial" | "full";

export const DELIVERY_STATUS_TONE: Record<DeliveryStatus, StatusTone> = {
  not_delivered: "neutral",
  scheduled: "info",
  partial: "warn",
  full: "good",
};

type Delivery = { status: JobStatus; isFinal: boolean };

/**
 * Where an MOF stands on delivery, from its delivery jobs (each with its DO's final flag).
 * Postponed deliveries do not count. Fully delivered means a delivery marked as the final
 * one is Done, as in the prototype; any other Done delivery makes it partial.
 */
export function deliveryStatus(deliveries: readonly Delivery[]): {
  state: DeliveryStatus;
  label: string;
  doneCount: number;
} {
  const live = deliveries.filter((delivery) => delivery.status !== "postponed");
  const done = live.filter((delivery) => delivery.status === "done");

  if (done.some((delivery) => delivery.isFinal)) {
    return { state: "full", label: "Fully delivered", doneCount: done.length };
  }
  if (done.length > 0) {
    const plural = done.length > 1 ? "s" : "";
    return {
      state: "partial",
      label: `Partially delivered (${done.length} DO${plural})`,
      doneCount: done.length,
    };
  }
  if (live.length > 0) {
    return { state: "scheduled", label: "Delivery scheduled", doneCount: 0 };
  }
  return { state: "not_delivered", label: "Not delivered", doneCount: 0 };
}

/** What must be ticked before goods go out. */
export function missingDeliveryChecks(mof: {
  paymentChecked: boolean;
}): string[] {
  const missing: string[] = [];
  if (!mof.paymentChecked) missing.push("payment status not checked");
  return missing;
}

/** Delivery orders start with MOFs dated from this day. */
export const DELIVERY_ORDERS_FROM = "2027-01-01";

/** Project stages that say the work itself is finished, paid or not. */
const WORK_DONE: readonly string[] = ["closed", "completed_payment_pending"];

/**
 * How far a past order keyed for the record has got. It has no delivery order or site visit
 * to move it, so its project stage says it is completed, or its delivery date that it is
 * delivered once the day has come. Null leaves the order to its own site stage.
 */
export function pastOrderProgress(
  order: {
    mofDate: string;
    stage: string;
    deliveryDate: string | null;
    deliveryOrders: number;
  },
  today: string,
): "completed" | "delivered" | null {
  if (order.mofDate >= DELIVERY_ORDERS_FROM || order.deliveryOrders > 0) {
    return null;
  }
  if (WORK_DONE.includes(order.stage)) return "completed";
  return order.deliveryDate !== null && order.deliveryDate <= today
    ? "delivered"
    : null;
}
