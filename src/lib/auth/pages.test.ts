import { describe, expect, it } from "vitest";
import type { JobRole } from "./job-role";
import {
  accessAllowed,
  canOpenPage,
  canSeeMargin,
  defaultAllowed,
  navPagesFor,
  type PageKey,
  type Viewer,
} from "./pages";

const viewer = (jobRole: JobRole, extra: Partial<Viewer> = {}): Viewer => ({
  jobRole,
  arrangesStock: false,
  sells: false,
  seesMargin: false,
  ...extra,
});

const navKeys = (person: Viewer, overrides = {}) =>
  navPagesFor(person, overrides).map((page) => page.key);

// The demo's tabsDefBase with ACCESS0 applied, keeping only pages built so far (claims is the
// Overtime page until Claims is built).
const DEFAULT_NAV: Record<string, { person: Viewer; keys: PageKey[] }> = {
  md: {
    person: viewer("md"),
    keys: [
      "dash",
      "cal",
      "inst",
      "cust",
      "proj",
      "cost",
      "mof",
      "do",
      "site",
      "stock",
      "tuft",
      "coll",
      "comm",
      "claims",
      "tasks",
      "tools",
      "leave",
      "rep",
      "drep",
      "mkt",
      "hr",
    ],
  },
  director: {
    person: viewer("director"),
    keys: [
      "dash",
      "cal",
      "inst",
      "cust",
      "proj",
      "cost",
      "do",
      "site",
      "stock",
      "tuft",
      "coll",
      "comm",
      "claims",
      "tasks",
      "tools",
      "leave",
      "rep",
      "drep",
    ],
  },
  bd: {
    person: viewer("bd"),
    keys: [
      "dash",
      "cal",
      "inst",
      "cust",
      "proj",
      "cost",
      "mof",
      "site",
      "stock",
      "tuft",
      "coll",
      "comm",
      "claims",
      "tasks",
      "tools",
      "leave",
      "drep",
    ],
  },
  sales: {
    person: viewer("sales"),
    keys: [
      "dash",
      "cal",
      "inst",
      "cust",
      "proj",
      "cost",
      "site",
      "stock",
      "tuft",
      "coll",
      "comm",
      "claims",
      "tasks",
      "tools",
      "leave",
      "rep",
    ],
  },
  arrange: {
    person: viewer("sales", { arrangesStock: true }),
    keys: [
      "dash",
      "cal",
      "inst",
      "cust",
      "proj",
      "cost",
      "site",
      "stock",
      "tuft",
      "coll",
      "comm",
      "claims",
      "tasks",
      "tools",
      "leave",
      "rep",
    ],
  },
  accounts: {
    person: viewer("accounts"),
    keys: [
      "dash",
      "cal",
      "inst",
      "cust",
      "proj",
      "cost",
      "mof",
      "do",
      "site",
      "stock",
      "tuft",
      "coll",
      "comm",
      "claims",
      "tasks",
      "tools",
      "leave",
      "rep",
      "drep",
      "mkt",
      "hr",
    ],
  },
  site: {
    person: viewer("site"),
    keys: [
      "today",
      "cal",
      "inst",
      "site",
      "srep",
      "claims",
      "tasks",
      "tools",
      "leave",
    ],
  },
  sellingSite: {
    person: viewer("site", { sells: true }),
    keys: [
      "today",
      "cal",
      "inst",
      "site",
      "srep",
      "cust",
      "proj",
      "coll",
      "comm",
      "claims",
      "tasks",
      "tools",
      "leave",
    ],
  },
  ssup: {
    person: viewer("ssup"),
    keys: [
      "dash",
      "cal",
      "inst",
      "mof",
      "do",
      "site",
      "stock",
      "tuft",
      "mkt",
      "tasks",
      "tools",
      "leave",
    ],
  },
  designer: {
    person: viewer("designer"),
    keys: ["dash", "tuft", "tasks", "tools", "leave"],
  },
  marketing: {
    person: viewer("marketing"),
    keys: ["dash", "mkt", "tasks", "site", "stock", "tuft", "tools", "leave"],
  },
  support: {
    person: viewer("support"),
    keys: [
      "dash",
      "cal",
      "cost",
      "mof",
      "do",
      "inst",
      "site",
      "stock",
      "tuft",
      "mkt",
      "tasks",
      "tools",
      "leave",
    ],
  },
};

describe("navPagesFor: defaults", () => {
  it.each(Object.entries(DEFAULT_NAV))(
    "%s gets the demo's default pages, in order",
    (_name, { person, keys }) => {
      expect(navKeys(person)).toEqual(keys);
    },
  );

  it("uses the demo's wording per role", () => {
    const labels = (person: Viewer) =>
      navPagesFor(person, {}).map((page) => page.label);
    expect(labels(viewer("site"))).toEqual([
      "Log work",
      "Calendar & itinerary",
      "My schedule",
      "Site Work",
      "My Report",
      "My claims",
      "Tasks",
      "Tools & Forms",
      "Leave",
    ]);
    expect(labels(viewer("support"))).toEqual([
      "Dashboard",
      "Calendar & itinerary",
      "Costing",
      "MOF Register",
      "Delivery orders",
      "Delivery & Installation",
      "Site Work",
      "Stock",
      "Custom samples",
      "Marketing expense",
      "Tasks",
      "Tools & Forms",
      "Leave",
    ]);
    expect(labels(viewer("marketing"))).toContain("Site photos");
  });

  it("opens Claims at /claims for everyone who has it", () => {
    for (const jobRole of ["sales", "site", "director", "accounts"] as const) {
      const claims = navPagesFor(viewer(jobRole), {}).find(
        (page) => page.key === "claims",
      );
      expect(claims?.href).toBe("/claims");
    }
  });

  it("names the claims page for each role", () => {
    const label = (person: Viewer) =>
      navPagesFor(person, {}).find((page) => page.key === "claims")?.label;
    expect(label(viewer("md"))).toBe("Travel claims");
    expect(label(viewer("accounts"))).toBe("Travel claims");
    expect(label(viewer("director"))).toBe("My travel claim");
    expect(label(viewer("bd"))).toBe("My travel claim");
    expect(label(viewer("sales"))).toBe("My travel claim");
    expect(label(viewer("site"))).toBe("My claims");
  });

  it("sends managers to Team Reports and others to their own report", () => {
    const report = (person: Viewer) =>
      navPagesFor(person, {}).find((page) => page.key === "rep");
    expect(report(viewer("md"))).toMatchObject({
      label: "Team Reports",
      href: "/reports/team",
    });
    expect(report(viewer("sales"))).toMatchObject({
      label: "My Report",
      href: "/reports",
    });
  });

  it("hides pages that are not built, even from the MD", () => {
    expect(canOpenPage(viewer("md"), "perf", {})).toBe(false);
  });
});

describe("overrides", () => {
  it("hides a page from a role in the sidebar and at the page check", () => {
    const overrides = { sales: { coll: false } };
    expect(navKeys(viewer("sales"), overrides)).not.toContain("coll");
    expect(canOpenPage(viewer("sales"), "coll", overrides)).toBe(false);
    expect(canOpenPage(viewer("bd"), "coll", overrides)).toBe(true);
  });

  it("adds a page in the role's own order, or after the role's pages", () => {
    const overrides = { sales: { mof: true, drep: true, srep: true } };
    const keys = navKeys(viewer("sales"), overrides);
    expect(keys.slice(4, 8)).toEqual(["proj", "cost", "mof", "site"]);
    expect(keys.slice(-2)).toEqual(["srep", "drep"]);
    expect(navPagesFor(viewer("sales"), overrides)).toContainEqual(
      expect.objectContaining({ key: "mof", label: "My Sales" }),
    );
  });

  it("treats a salesperson who arranges stock as their own column", () => {
    const overrides = { arrange: { mof: true } };
    expect(canOpenPage(viewer("sales"), "mof", overrides)).toBe(false);
    expect(
      canOpenPage(viewer("sales", { arrangesStock: true }), "mof", overrides),
    ).toBe(true);
  });

  it("always allows the MD", () => {
    const overrides = { md: { coll: false, margin: false } };
    expect(canOpenPage(viewer("md"), "coll", overrides)).toBe(true);
    expect(accessAllowed("md", "margin", overrides)).toBe(true);
    expect(canSeeMargin(viewer("md"), overrides)).toBe(true);
  });
});

describe("margin", () => {
  it("defaults to the MD, HR & Accounts and Purchasing", () => {
    expect(defaultAllowed("accounts", "margin")).toBe(true);
    expect(defaultAllowed("support", "margin")).toBe(true);
    expect(defaultAllowed("director", "margin")).toBe(false);
    expect(defaultAllowed("sales", "margin")).toBe(false);
  });

  it("follows the role's override", () => {
    expect(
      canSeeMargin(viewer("director"), { director: { margin: true } }),
    ).toBe(true);
    expect(
      canSeeMargin(viewer("support"), { support: { margin: false } }),
    ).toBe(false);
  });

  it("is given to one person by their own tick", () => {
    expect(canSeeMargin(viewer("sales", { seesMargin: true }), {})).toBe(true);
  });
});

describe("Custom samples and Marketing expense", () => {
  const roles = [
    "md",
    "accounts",
    "director",
    "bd",
    "sales",
    "arrange",
    "site",
    "ssup",
    "support",
    "designer",
    "marketing",
  ] as const;

  it("gives Custom samples to every role but the site supervisor", () => {
    expect(roles.filter((role) => defaultAllowed(role, "tuft"))).toEqual(
      roles.filter((role) => role !== "site"),
    );
  });

  it("gives Marketing expense to the MD, accounts, sales support, purchasing and marketing", () => {
    expect(roles.filter((role) => defaultAllowed(role, "mkt"))).toEqual([
      "md",
      "accounts",
      "ssup",
      "support",
      "marketing",
    ]);
  });

  it("lists Custom samples in the sidebar of every role that has it", () => {
    for (const role of roles) {
      const person = viewer(role === "arrange" ? "sales" : role, {
        arrangesStock: role === "arrange",
      });
      expect(navKeys(person).includes("tuft")).toBe(role !== "site");
      expect(canOpenPage(person, "tuft", {})).toBe(role !== "site");
    }
  });

  it("lists Marketing expense in the sidebar of every role that has it", () => {
    for (const role of roles) {
      const person = viewer(role === "arrange" ? "sales" : role, {
        arrangesStock: role === "arrange",
      });
      const has = defaultAllowed(role, "mkt");
      expect(navKeys(person).includes("mkt")).toBe(has);
      expect(canOpenPage(person, "mkt", {})).toBe(has);
    }
  });

  it("lets the MD grant either page to another role", () => {
    expect(accessAllowed("director", "mkt", { director: { mkt: true } })).toBe(
      true,
    );
    expect(accessAllowed("site", "tuft", { site: { tuft: true } })).toBe(true);
  });
});

describe("Delivery orders", () => {
  const page = (person: Viewer, overrides = {}) =>
    navPagesFor(person, overrides).find((entry) => entry.key === "do");

  it("opens by default for the MD, directors, sales support and accounts", () => {
    for (const role of [
      "md",
      "director",
      "support",
      "accounts",
      "ssup",
    ] as const) {
      expect(page(viewer(role))).toEqual({
        key: "do",
        label: "Delivery orders",
        href: "/delivery-orders",
        group: "main",
      });
    }
  });

  it("stays closed for everyone else", () => {
    for (const role of [
      "bd",
      "sales",
      "site",
      "designer",
      "marketing",
    ] as const) {
      expect(canOpenPage(viewer(role), "do", {})).toBe(false);
    }
    expect(
      canOpenPage(viewer("sales", { arrangesStock: true }), "do", {}),
    ).toBe(false);
  });

  it("sits directly below the MOF register for everyone who has both", () => {
    const below = (person: Viewer, overrides = {}) => {
      const keys = navKeys(person, overrides);
      return keys[keys.indexOf("mof") + 1];
    };
    expect(below(viewer("md"))).toBe("do");
    expect(below(viewer("support"))).toBe("do");
    expect(below(viewer("accounts"))).toBe("do");
    // Given the MOF register after the defaults were set, Delivery orders still follows it.
    expect(below(viewer("director"), { director: { mof: true } })).toBe("do");
    expect(below(viewer("sales"), { sales: { mof: true, do: true } })).toBe(
      "do",
    );
  });

  it("lets the MD give it to another role or take it away", () => {
    expect(canOpenPage(viewer("sales"), "do", { sales: { do: true } })).toBe(
      true,
    );
    expect(
      canOpenPage(viewer("support"), "do", { support: { do: false } }),
    ).toBe(false);
  });
});

describe("defaultAllowed", () => {
  it("shows Tools & Forms to every role", () => {
    expect(defaultAllowed("designer", "tools")).toBe(true);
  });

  it("applies the demo's ACCESS0", () => {
    expect(defaultAllowed("sales", "mof")).toBe(false);
    expect(defaultAllowed("director", "mof")).toBe(false);
    expect(defaultAllowed("site", "cost")).toBe(false);
    expect(defaultAllowed("support", "cost")).toBe(true);
  });
});
