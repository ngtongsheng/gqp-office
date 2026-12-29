import { describe, expect, it } from "vitest";
import { parsePeople } from "./add-company-schema";

const row = (name: string, mobile: string) => ({ name, mobile, title: "" });
const blank = row("", "");

describe("parsePeople", () => {
  it("skips empty rows and tidies the numbers", () => {
    expect(parsePeople([row(" Joyce ", "012-345 6789"), blank])).toEqual({
      people: [{ name: "Joyce", mobile: "60123456789", title: null }],
    });
  });

  it("names the row with the problem", () => {
    expect(parsePeople([blank, row("Joyce", "123")])).toEqual({
      error:
        "Person 2: Enter a full Malaysian mobile number, like 012-345 6789.",
    });
  });

  it("refuses the same number twice and an empty list", () => {
    const twice = [row("A", "012-345 6789"), row("B", "0123456789")];
    expect(parsePeople(twice)).toHaveProperty("error");
    expect(parsePeople([blank])).toEqual({
      error: "Key in at least one person.",
    });
  });
});
