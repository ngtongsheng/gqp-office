import { describe, expect, it } from "vitest";
import { liveValue } from "./live-values";

const saved = { total: "22000", received: "0", cost: "4000" };

describe("liveValue", () => {
  it("recalculates from what is typed before saving", () => {
    const typed = { total: "10000", received: "10000" };

    expect(liveValue("Balance (RM)", saved, typed)).toContain("0.00");
    expect(liveValue("Received %", saved, typed)).toBe("100%");
    expect(liveValue("Margin %", saved, typed)).toBe("60%");
  });

  it("leaves a row alone when no money was typed", () => {
    expect(liveValue("Balance (RM)", saved, { total: "1" })).not.toBeNull();
    expect(liveValue("Balance (RM)", saved, undefined)).toBeNull();
  });
});
