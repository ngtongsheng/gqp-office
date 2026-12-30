import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createTestDatabase, type TestDatabase } from "./harness";

let t: TestDatabase;

beforeAll(async () => {
  t = await createTestDatabase();
});

afterAll(async () => {
  await t.close();
});

async function rowsFor(role: "md" | "accounts" | "support" | "ssup" | "sales") {
  await t.actAs(role);
  const { rows } = await t.db.query("select * from public.mof_sales_targets()");
  return rows;
}

describe("mof_sales_targets", () => {
  it.each(["md", "accounts"] as const)(
    "lets %s see everyone's target",
    async (role) => {
      expect((await rowsFor(role)).length).toBeGreaterThan(1);
    },
  );

  it.each(["support", "ssup", "sales"] as const)(
    "gives %s nothing",
    async (role) => {
      expect(await rowsFor(role)).toEqual([]);
    },
  );
});
