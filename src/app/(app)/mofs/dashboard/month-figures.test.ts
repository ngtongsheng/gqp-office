import { describe, expect, it } from "vitest";
import type { RollupOrder } from "@/lib/domain/order-rollup";
import { monthSales, parseReportMonth, shareOf } from "./month-figures";

const order = (loaDate: string, invoice: number): RollupOrder => ({
  salespersonId: "s",
  loaDate,
  stage: "ordered",
  invoiceDate: null,
  invoice,
  outstanding: 0,
});

describe("parseReportMonth", () => {
  it("takes a month and falls back to this one", () => {
    expect(parseReportMonth("2026-11", "2026-12-28")).toBe("2026-11-01");
    expect(parseReportMonth("2026-13", "2026-12-28")).toBe("2026-12-01");
    expect(parseReportMonth(undefined, "2026-12-28")).toBe("2026-12-01");
  });
});

describe("monthSales", () => {
  it("counts the month, and the year only up to it", () => {
    const orders = [
      order("2025-11-30", 1),
      order("2026-01-05", 10),
      order("2026-11-30", 100),
      order("2026-12-01", 1000),
    ];
    const { month, year } = monthSales(orders, "2026-11-01");
    expect(month).toEqual({ count: 1, value: 100 });
    expect(year).toEqual({ count: 2, value: 110 });
  });
});

describe("shareOf", () => {
  it("rounds, and shows a dash for nothing", () => {
    expect(shareOf(1, 3)).toBe("33%");
    expect(shareOf(0, 3)).toBe("–");
    expect(shareOf(0, 0)).toBe("–");
  });
});
