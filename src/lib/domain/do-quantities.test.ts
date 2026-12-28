import { describe, expect, it } from "vitest";
import type { DoLine } from "./delivery-order";
import { deliverySummary } from "./delivery-summary";
import {
  doLineForMofProduct,
  earlierNotShown,
  isOverLeft,
  matchLinesToMof,
  mofItemName,
  type OrderedProduct,
  quantityLeft,
  remainingText,
} from "./do-quantities";

const c5: OrderedProduct = {
  product: "Carpet tile 50x50",
  code: "C5-201",
  qty: 5000,
  unit: "sqft",
};
const glue: OrderedProduct = {
  product: "Adhesive",
  code: "",
  qty: 6,
  unit: "pcs",
};

const line = (fields: Partial<DoLine> = {}): DoLine => ({
  product: "Carpet Tile",
  code: null,
  description: null,
  batch: null,
  covers: null,
  unit: "sqft",
  qty: 0,
  ...fields,
});

describe("quantityLeft", () => {
  it("takes what earlier DOs delivered off what the MOF ordered", () => {
    const earlier = [
      { item: "C5-201", unit: "sqft", qty: 1200 },
      { item: "Adhesive", unit: "Pc", qty: 2 },
    ];
    expect(quantityLeft(c5, "sqft", earlier)).toEqual({
      earlier: 1200,
      left: 3800,
    });
  });

  it("is the full order when nothing was delivered yet", () => {
    expect(quantityLeft(c5, "sqft", [])).toEqual({ earlier: 0, left: 5000 });
  });

  it("adds sqft with decimals without float noise", () => {
    const earlier = [
      { item: "C5-201", unit: "sqft", qty: 0.1 },
      { item: "C5-201", unit: "sqft", qty: 0.2 },
      { item: "C5-201", unit: "sqft", qty: 1234.55 },
    ];
    expect(quantityLeft(c5, "sqft", earlier)).toEqual({
      earlier: 1234.85,
      left: 3765.15,
    });
  });

  it("counts only the same item in the same unit", () => {
    const earlier = [
      { item: "C5-201", unit: "Box", qty: 40 },
      { item: "C5-202", unit: "sqft", qty: 900 },
    ];
    expect(quantityLeft(c5, "sqft", earlier).earlier).toBe(0);
  });

  it("names a product without a code by its product name", () => {
    expect(mofItemName(glue)).toBe("Adhesive");
    const earlier = [{ item: "Adhesive", unit: "Pc", qty: 2 }];
    expect(quantityLeft(glue, "Pc", earlier)).toEqual({ earlier: 2, left: 4 });
  });

  it("never goes below zero when more was delivered than ordered", () => {
    const earlier = [{ item: "C5-201", unit: "sqft", qty: 5200 }];
    expect(quantityLeft(c5, "sqft", earlier)).toEqual({
      earlier: 5200,
      left: 0,
    });
  });

  it("leaves out a postponed delivery, which sent nothing", () => {
    const jobs = [
      ["a", "done"],
      ["b", "postponed"],
      ["c", "done"],
    ].map(([id, status], index) => ({
      id: id as string,
      jobType: "delivery" as const,
      status: status as "done" | "postponed",
      scheduledOn: `2026-12-0${index + 1}`,
      order: null,
    }));
    const lines = new Map([
      ["a", [line({ code: "C5-201", qty: 1000 })]],
      ["b", [line({ code: "C5-201", qty: 2500 })]],
      ["c", [line({ code: "C5-201", qty: 750.5 })]],
    ]);
    const { totals } = deliverySummary(jobs, lines);
    expect(quantityLeft(c5, "sqft", totals)).toEqual({
      earlier: 1750.5,
      left: 3249.5,
    });
  });
});

describe("isOverLeft", () => {
  it("warns only when the quantity is more than what is left", () => {
    expect(isOverLeft(3800, 3800)).toBe(false);
    expect(isOverLeft(3800.01, 3800)).toBe(true);
    expect(isOverLeft(0, 0)).toBe(false);
  });
});

describe("earlierNotShown", () => {
  it("keeps the earlier deliveries no row accounts for", () => {
    const earlier = [
      { item: "C5-201", unit: "sqft", qty: 10 },
      { item: "C5-201", unit: "Box", qty: 3 },
      { item: "Tape", unit: "Pc", qty: 5 },
    ];
    expect(
      earlierNotShown([{ item: "C5-201", unit: "sqft" }], earlier),
    ).toEqual([
      { item: "C5-201", unit: "Box", qty: 3 },
      { item: "Tape", unit: "Pc", qty: 5 },
    ]);
  });
});

describe("matchLinesToMof", () => {
  it("pairs a saved line with its MOF product by code, whatever the case", () => {
    const saved = line({ code: "c5-201", qty: 800 });
    const { matched, extras } = matchLinesToMof([c5, glue], [saved]);
    expect(matched).toEqual([saved, null]);
    expect(extras).toEqual([]);
  });

  it("pairs a code-less line by its description, then by its product group", () => {
    const byName = line({
      product: "Adhesive",
      description: "adhesive",
      unit: "Pc",
    });
    const byGroup = line({ product: "Adhesive", unit: "Pc" });
    expect(matchLinesToMof([glue], [byName, byGroup]).matched).toEqual([
      byName,
    ]);
    expect(matchLinesToMof([glue], [byGroup]).matched).toEqual([byGroup]);
  });

  it("uses each saved line once and keeps the rest as extras", () => {
    const first = line({ code: "C5-201", qty: 100 });
    const second = line({ code: "C5-201", qty: 200 });
    const other = line({ code: "X-1", qty: 5 });
    const { matched, extras } = matchLinesToMof(
      [c5, c5],
      [first, other, second],
    );
    expect(matched).toEqual([first, second]);
    expect(extras).toEqual([other]);
  });
});

describe("doLineForMofProduct", () => {
  it("makes a new line from the MOF product", () => {
    expect(doLineForMofProduct(c5, 1500.5, null)).toEqual({
      product: "Carpet Tile",
      code: "C5-201",
      description: "Carpet tile 50x50",
      qty: 1500.5,
      unit: "sqft",
      covers: "",
      batch: "",
    });
  });

  it("keeps the unit, covers and batch of a saved line", () => {
    const saved = line({
      code: "C5-201",
      description: "Grey",
      unit: "Box",
      covers: "1550 sqft",
      batch: "L7",
    });
    expect(doLineForMofProduct(c5, 40, saved)).toEqual({
      product: "Carpet Tile",
      code: "C5-201",
      description: "Grey",
      qty: 40,
      unit: "Box",
      covers: "1550 sqft",
      batch: "L7",
    });
  });
});

describe("remainingText", () => {
  it("fills what is left, and nothing once it is all delivered", () => {
    const sqft = (qty: number) => [{ item: "C5-201", unit: "sqft", qty }];
    expect(remainingText(c5, "sqft", sqft(1200))).toBe("3800");
    expect(remainingText(c5, "sqft", sqft(5000))).toBe("");
  });
});
