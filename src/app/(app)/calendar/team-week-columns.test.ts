import { describe, expect, it } from "vitest";
import { teamWeekColumns } from "./team-week-columns";

const choices = [
  { id: "awal", name: "Awal" },
  { id: "eddie", name: "Eddie" },
  { id: "jany", name: "Jany" },
  { id: "vicky", name: "Vicky" },
  { id: "wm", name: "Wai Mun" },
];

describe("teamWeekColumns", () => {
  it("lists sales and site even with nothing planned, others only when busy, never the MD", () => {
    const columns = teamWeekColumns({
      choices,
      shownIds: new Set(["awal", "eddie", "outside-my-team"]),
      hiddenIds: new Set(["vicky"]),
      ownerIds: new Set(["vicky", "wm"]),
    });
    expect(columns.map((member) => member.name)).toEqual([
      "Awal",
      "Eddie",
      "Wai Mun",
    ]);
  });
});
