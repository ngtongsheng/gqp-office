import { describe, expect, it } from "vitest";
import { blankPerson, pasteCells } from "./people-rows";

describe("pasteCells", () => {
  it("fills right and down from the box pasted into, adding rows", () => {
    const rows = pasteCells(
      [blankPerson()],
      0,
      0,
      "Amy\t012-345 6789\tDesigner\textra\r\nBen\t013-222 3333\r\n",
    );
    expect(rows).toEqual([
      { name: "Amy", mobile: "012-345 6789", title: "Designer" },
      { name: "Ben", mobile: "013-222 3333", title: "" },
    ]);
  });

  it("starts at the column pasted into and keeps the other boxes", () => {
    const rows = pasteCells(
      [{ name: "Amy", mobile: "", title: "" }],
      0,
      1,
      "012-345 6789\tDesigner",
    );
    expect(rows).toEqual([
      { name: "Amy", mobile: "012-345 6789", title: "Designer" },
    ]);
  });
});
