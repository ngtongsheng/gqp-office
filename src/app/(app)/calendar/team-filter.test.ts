import { describe, expect, it } from "vitest";
import { teamFilter } from "./team-filter";

const members = [
  { id: "eddie", name: "Eddie" },
  { id: "awal", name: "Awal" },
];
const groups = { sales: new Set(["eddie"]), site: new Set(["awal"]) };

const pick = (picked: string | undefined) =>
  teamFilter({ members, picked, groups });

describe("teamFilter", () => {
  it("shows everyone until something is picked", () => {
    expect(pick(undefined).picked).toBeUndefined();
  });

  it("picks one name or one team", () => {
    expect(pick("eddie").who).toBe("eddie");
    expect(pick("site").who).toBeUndefined();
    expect(pick("site").only).toEqual(new Set(["awal"]));
  });

  it("ignores a choice it does not offer", () => {
    expect(pick("someone").picked).toBeUndefined();
  });
});
