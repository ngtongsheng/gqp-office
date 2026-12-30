import { describe, expect, it } from "vitest";
import { poSteps, poTiming } from "./po-tracking";

const po = { poDate: "2026-12-01", leadTimeDays: 14 };

describe("po tracking", () => {
  it("counts days late only while the goods have not arrived", () => {
    expect(poTiming({ ...po, status: "shipping" }, "2026-12-20")).toEqual({
      eta: "2026-12-15",
      daysLate: 5,
    });
    expect(
      poTiming({ ...po, status: "delivered" }, "2026-12-20").daysLate,
    ).toBeNull();
  });

  it("fills the sheet's three steps from the status", () => {
    expect(poSteps("in_production")).toEqual({
      ordering: "Ordered",
      production: "In production",
      delivery: "",
    });
  });
});
