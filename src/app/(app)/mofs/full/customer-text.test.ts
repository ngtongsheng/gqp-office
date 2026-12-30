import { describe, expect, it } from "vitest";
import { customerText, splitCustomer } from "./customer-text";

describe("customerText", () => {
  it("shows the name with the phone in brackets", () => {
    expect(customerText("Zakwan", "019-9604702")).toBe("Zakwan (019-9604702)");
  });

  it("does not repeat a name the contact already holds", () => {
    expect(customerText("Kevin", "Kevin (017 9478827)")).toBe(
      "Kevin (017 9478827)",
    );
  });

  it("shows whichever one there is", () => {
    expect(customerText(null, "012-4248935")).toBe("012-4248935");
    expect(customerText("Reno", null)).toBe("Reno");
    expect(customerText(null, null)).toBe("");
  });
});

describe("splitCustomer", () => {
  it("reads the name and phone back", () => {
    expect(splitCustomer("Bernice (012 2962608)")).toEqual({
      customerName: "Bernice",
      customerMobile: "012 2962608",
    });
  });

  it("takes a number alone as the phone and words alone as the name", () => {
    expect(splitCustomer("016-3454318").customerMobile).toBe("016-3454318");
    expect(splitCustomer("Darren").customerName).toBe("Darren");
  });
});
