import { describe, expect, it } from "vitest";
import {
  deliveryOrderNumber,
  deliveryStatus,
  isDoRunningNo,
  missingDeliveryChecks,
  pastOrderProgress,
} from "./delivery-status";

const delivery = (
  status: "scheduled" | "in_progress" | "done" | "postponed",
  isFinal = false,
) => ({ status, isFinal });

describe("deliveryStatus", () => {
  it("is not delivered when there are no deliveries", () => {
    expect(deliveryStatus([]).state).toBe("not_delivered");
  });

  it("is scheduled while no delivery is done", () => {
    const result = deliveryStatus([
      delivery("scheduled"),
      delivery("in_progress"),
    ]);
    expect(result).toMatchObject({
      state: "scheduled",
      label: "Delivery scheduled",
    });
  });

  it("ignores postponed deliveries", () => {
    expect(deliveryStatus([delivery("postponed")]).state).toBe("not_delivered");
    expect(
      deliveryStatus([delivery("postponed", true), delivery("scheduled")])
        .state,
    ).toBe("scheduled");
  });

  it("is partial once a delivery is done without being the final one", () => {
    const result = deliveryStatus([
      delivery("done"),
      delivery("scheduled", true),
    ]);
    expect(result).toMatchObject({
      state: "partial",
      label: "Partially delivered (1 DO)",
      doneCount: 1,
    });
  });

  it("counts every done delivery in the partial label", () => {
    expect(deliveryStatus([delivery("done"), delivery("done")]).label).toBe(
      "Partially delivered (2 DOs)",
    );
  });

  it("is fully delivered only when a final delivery is done", () => {
    expect(
      deliveryStatus([delivery("done"), delivery("done", true)]),
    ).toMatchObject({
      state: "full",
      label: "Fully delivered",
      doneCount: 2,
    });
    expect(deliveryStatus([delivery("in_progress", true)]).state).toBe(
      "scheduled",
    );
  });
});

describe("deliveryOrderNumber", () => {
  it("puts the running number after the MOF number", () => {
    expect(deliveryOrderNumber("MOF2611", "5563")).toBe("MOF26115563");
  });

  it("has no number until Zoho issues the running number", () => {
    expect(deliveryOrderNumber("MOF2611", null)).toBeNull();
    expect(deliveryOrderNumber("MOF2611", "")).toBeNull();
  });
});

describe("isDoRunningNo", () => {
  it("accepts exactly four digits", () => {
    expect(isDoRunningNo("5563")).toBe(true);
    expect(isDoRunningNo("556")).toBe(false);
    expect(isDoRunningNo("55633")).toBe(false);
    expect(isDoRunningNo("MOF5")).toBe(false);
  });
});

describe("missingDeliveryChecks", () => {
  it("lists what is not yet ticked on the MOF", () => {
    expect(missingDeliveryChecks({ paymentChecked: false })).toEqual([
      "payment status not checked",
    ]);
    expect(missingDeliveryChecks({ paymentChecked: true })).toEqual([]);
  });
});

describe("pastOrderProgress", () => {
  const order = {
    mofDate: "2026-02-01",
    stage: "pending_delivery",
    deliveryDate: "2026-02-24",
    deliveryOrders: 0,
  };

  it("counts a 2026 order delivered once its delivery date has come", () => {
    expect(pastOrderProgress(order, "2026-02-24")).toBe("delivered");
    expect(pastOrderProgress(order, "2026-02-23")).toBe(null);
  });

  it("counts a finished 2026 order completed, paid or not", () => {
    const today = "2026-03-01";
    for (const stage of ["closed", "completed_payment_pending"]) {
      expect(
        pastOrderProgress({ ...order, stage, deliveryDate: null }, today),
      ).toBe("completed");
    }
  });

  it("leaves orders with delivery orders, and 2027 orders, alone", () => {
    const closed = { ...order, stage: "closed" };
    const today = "2027-03-01";
    expect(pastOrderProgress({ ...closed, deliveryOrders: 1 }, today)).toBe(
      null,
    );
    expect(pastOrderProgress({ ...closed, mofDate: "2027-01-01" }, today)).toBe(
      null,
    );
  });
});
