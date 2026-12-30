import { describe, expect, it } from "vitest";
import { cellEditsSchema, toCellRows } from "./cell-edits";

const id = "11111111-1111-4111-8111-111111111111";

describe("cell edits", () => {
  it("sends only the typed cells, under the database's names", () => {
    const edits = cellEditsSchema.parse([
      { id, deliveryDate: "", retentionPct: "5", cost: "1,200.50" },
    ]);

    expect(toCellRows(edits)).toEqual([
      { id, delivery_date: null, retention_pct: 5, cost: 1200.5 },
    ]);
  });

  it("refuses a cost that is not money", () => {
    expect(cellEditsSchema.safeParse([{ id, cost: "abc" }]).success).toBe(
      false,
    );
  });
});
