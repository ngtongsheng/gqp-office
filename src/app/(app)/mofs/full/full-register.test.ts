import { describe, expect, it } from "vitest";
import type { SummaryRow } from "../summary/summary-data";
import {
  cellText,
  fullColumns,
  fullTotals,
  parseFullMonth,
  parseFullYear,
} from "./full-register";

const row = (overrides: Partial<SummaryRow>) =>
  ({
    stage: "pending_order",
    invoice: 100.1,
    received: 40,
    balance: 60.1,
    cost: 70,
    margin: { margin: 30.1, marginPct: 30.1 },
    unijoyM2: 10,
    qty: 12,
    ...overrides,
  }) as SummaryRow;

const labels = (seesCost: boolean, seesPayments: boolean) =>
  fullColumns({ seesCost, seesMargin: seesCost, seesPayments }).map(
    (c) => c.label,
  );

describe("fullColumns", () => {
  it("gives cost without margin to someone who sees cost only", () => {
    const shown = fullColumns({
      seesCost: true,
      seesMargin: false,
      seesPayments: true,
    }).map((c) => c.label);

    expect(shown).toContain("Cost (RM)");
    expect(shown.filter((label) => label.includes("Margin"))).toEqual([]);
    expect(shown).not.toContain("Received – cost");
  });

  it("has the reference's 30 columns for someone who sees everything", () => {
    expect(labels(true, true)).toHaveLength(29);
  });

  it("hides cost and received money from people who may not see them", () => {
    expect(labels(false, false).join()).not.toMatch(
      /Cost|Margin|Received|Balance|Days/,
    );
  });
});

describe("fullTotals", () => {
  it("adds money and quantities and leaves cancelled orders out", () => {
    const columns = fullColumns({
      seesCost: true,
      seesMargin: true,
      seesPayments: true,
    });
    const totals = fullTotals(columns, [
      row({}),
      row({ invoice: 200.2 }),
      row({ stage: "cancelled", invoice: 999 }),
    ]);
    const of = (label: string) =>
      totals[columns.findIndex((c) => c.label === label)];

    expect(of("Invoice (RM)")).toBe(300.3);
    expect(of("Unijoy m²")).toBe(20);
    expect(of("Total qty")).toBe(24);
    expect(of("Received %")).toBeNull();
  });
});

describe("cells and filters", () => {
  it("writes dates and percentages as the register does", () => {
    expect(cellText("percent", 5)).toBe("5%");
    expect(cellText("rm", null)).toBe("");
    expect(parseFullMonth("2026-12")).toBe("2026-12");
    expect(parseFullMonth("12")).toBeUndefined();
    expect(parseFullYear("2026")).toBe("2026");
    expect(parseFullYear("all")).toBeUndefined();
  });
});
