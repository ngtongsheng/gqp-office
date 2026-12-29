import { describe, expect, it } from "vitest";
import { teamFilter } from "./team-filter";

const members = [
  { id: "eddie", name: "Eddie" },
  { id: "vernice", name: "Vernice" },
];

describe("teamFilter", () => {
  it("shows everyone until a name is picked", () => {
    expect(teamFilter({ members, picked: undefined }).who).toBeUndefined();
    expect(teamFilter({ members, picked: "eddie" }).who).toBe("eddie");
  });

  it("ignores a name it does not offer", () => {
    expect(teamFilter({ members, picked: "someone" }).who).toBeUndefined();
  });
});
