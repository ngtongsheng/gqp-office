import { describe, expect, it } from "vitest";
import type { RollupOrder } from "@/lib/domain/order-rollup";
import { monthlySales, salespersonSales } from "./salesperson-sales-data";

const order = (overrides: Partial<RollupOrder>): RollupOrder => ({
  salespersonId: "a",
  loaDate: "2026-12-05",
  stage: "pending_order",
  invoiceDate: null,
  invoice: 1000,
  outstanding: 400,
  ...overrides,
});

describe("salespersonSales", () => {
  const people = [
    { id: "a", name: "Eddie", yearlyTarget: 5000 },
    { id: "b", name: "Sarah", yearlyTarget: null },
    { id: "c", name: "Nobody", yearlyTarget: null },
  ];

  it("totals the month, the year and what is owed", () => {
    const rows = salespersonSales(
      [
        order({}),
        order({ loaDate: "2026-02-01", outstanding: 100 }),
        order({ loaDate: "2025-12-05", outstanding: 50 }),
        order({ salespersonId: "b" }),
      ],
      people,
      "2026-12-30",
    );

    expect(rows[0]).toEqual({
      id: "a",
      name: "Eddie",
      month: 1000,
      year: 2000,
      target: 5000,
      mofs: 2,
      outstanding: 550,
    });
    expect(rows.map((row) => row.name)).toEqual(["Eddie", "Sarah"]);
  });
});

describe("monthlySales", () => {
  it("puts each order in its month and adds everyone up", () => {
    const order = (salespersonId: string, loaDate: string, invoice: number) =>
      ({ salespersonId, loaDate, invoice }) as Parameters<
        typeof monthlySales
      >[0][number];
    const rows = monthlySales(
      [
        order("a", "2026-03-05", 100),
        order("b", "2026-03-20", 50),
        order("a", "2025-03-01", 999),
      ],
      [{ id: "a", name: "A" }],
      2026,
    );

    expect(rows.map((row) => [row.name, row.months[2], row.total])).toEqual([
      ["A", 100, 100],
      ["Everyone", 150, 150],
    ]);
  });
});
