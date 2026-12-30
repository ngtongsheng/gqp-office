import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createTestDatabase, type TestDatabase } from "./harness";

let t: TestDatabase;

beforeAll(async () => {
  t = await createTestDatabase();
});

afterAll(async () => {
  await t.close();
});

async function filerIds() {
  await t.actAs("md");
  const { rows } = await t.db.query<{ id: string }>(
    "select id from public.report_filers()",
  );
  return rows.map((row) => row.id);
}

describe("report_filers", () => {
  it("leaves out someone who has left", async () => {
    expect(await filerIds()).toContain(t.profileIds.sales);

    await t.actAs(null);
    await t.db.query(
      "update public.profiles set active = false where id = $1",
      [t.profileIds.sales],
    );

    expect(await filerIds()).not.toContain(t.profileIds.sales);
  });
});
