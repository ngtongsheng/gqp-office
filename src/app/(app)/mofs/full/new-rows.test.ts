import { describe, expect, it } from "vitest";
import { newRowsText } from "./new-rows";

describe("newRowsText", () => {
  it("sends only the columns typed in, without breaking the table", () => {
    expect(
      newRowsText([
        { mofNo: "P1", companyName: "A\tB" },
        { mofNo: "P2", received: "50" },
      ]),
    ).toBe("MOF no\tCompany\tReceived (RM)\nP1\tA B\t\nP2\t\t50");
  });
});
