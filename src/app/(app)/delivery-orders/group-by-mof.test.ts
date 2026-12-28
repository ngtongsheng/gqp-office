import { describe, expect, it } from "vitest";
import { groupByMof } from "./group-by-mof";

const row = (jobId: string, mofId: string, doDate: string) => ({
  jobId,
  mofId,
  doDate,
  runningNo: "",
});

describe("groupByMof", () => {
  it("keeps a MOF's deliveries together and numbers them by date", () => {
    const grouped = groupByMof([
      row("c", "p1", "2027-01-12"),
      row("x", "p2", "2027-01-07"),
      row("a", "p1", "2026-12-18"),
    ]);
    expect(grouped.map((r) => [r.jobId, r.nth])).toEqual([
      ["a", 1],
      ["c", 2],
      ["x", 1],
    ]);
  });
});
