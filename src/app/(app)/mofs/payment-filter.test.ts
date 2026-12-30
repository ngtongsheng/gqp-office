import { describe, expect, it } from "vitest";
import { matchesPayment } from "./payment-filter";

const order = {
  invoice: 1000,
  received: 500,
  invoiceNo: "INV-1",
  invoiceDate: "2026-11-01",
};

describe("matchesPayment", () => {
  it("lists what has received less than the percentage", () => {
    expect(matchesPayment(order, "75")).toBe(true);
    expect(matchesPayment(order, "50")).toBe(false);
    expect(matchesPayment(order, "unpaid")).toBe(true);
    expect(matchesPayment(order, "paid")).toBe(false);
  });

  it("counts a fully received order as paid", () => {
    const paid = { ...order, received: 1000 };
    expect(matchesPayment(paid, "paid")).toBe(true);
    expect(matchesPayment(paid, "unpaid")).toBe(false);
  });

  it("finds orders with no invoice yet", () => {
    expect(matchesPayment(order, "uninvoiced")).toBe(false);
    expect(
      matchesPayment(
        { ...order, invoiceNo: null, invoiceDate: null },
        "uninvoiced",
      ),
    ).toBe(true);
  });
});
