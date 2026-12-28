import { describe, expect, it } from "vitest";
import { paymentStatus } from "./summary-data";

const row = {
  invoice: 1000,
  received: 0,
  receivedPct: 0,
  invoiceDate: "2026-12-01" as string | null,
};

describe("paymentStatus", () => {
  it("says an invoiced order with no money is not paid", () => {
    expect(paymentStatus(row).label).toBe("Not paid");
  });
  it("does not call an order unpaid before it is invoiced", () => {
    expect(paymentStatus({ ...row, invoiceDate: null }).label).toBe(
      "Not invoiced yet",
    );
  });
  it("shows how much of a part payment has come in", () => {
    expect(
      paymentStatus({ ...row, received: 300, receivedPct: 30 }).label,
    ).toBe("Part paid 30%");
  });
  it("says paid in full once the money matches the invoice", () => {
    expect(
      paymentStatus({ ...row, received: 1000, receivedPct: 100 }).label,
    ).toBe("Paid in full");
  });
});
