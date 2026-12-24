import { describe, expect, it } from "vitest";
import { plainRefusal } from "./plain-refusal";

describe("plainRefusal", () => {
  it("returns the database's own words for a refusal", () => {
    expect(
      plainRefusal({ code: "42501", message: "This sample was given away." }),
    ).toBe("This sample was given away.");
  });

  it("returns nothing for a bare policy refusal or another error", () => {
    expect(
      plainRefusal({
        code: "42501",
        message: 'new row violates row-level security policy for table "t"',
      }),
    ).toBeNull();
    expect(
      plainRefusal({ code: "23505", message: "duplicate key" }),
    ).toBeNull();
  });
});
