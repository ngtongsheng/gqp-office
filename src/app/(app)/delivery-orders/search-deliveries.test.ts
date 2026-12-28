import { describe, expect, it } from "vitest";
import { searchDeliveries } from "./search-deliveries";

const rows = [
  {
    doNo: "P15609205",
    mofNo: "P1560",
    companyName: "Lakeview Offices",
    projectName: "Tower",
  },
  { doNo: "", mofNo: "P1601", companyName: "Acme", projectName: "Lobby" },
];

const found = (query: string) =>
  searchDeliveries(rows, query).map((row) => row.mofNo);

describe("searchDeliveries", () => {
  it("finds by DO no., MOF no., company or project, ignoring case", () => {
    expect(found("9205")).toEqual(["P1560"]);
    expect(found("p1601")).toEqual(["P1601"]);
    expect(found(" lakeview ")).toEqual(["P1560"]);
    expect(found("lobby")).toEqual(["P1601"]);
  });

  it("keeps everything when nothing is typed", () => {
    expect(found("")).toEqual(["P1560", "P1601"]);
  });
});
