import { afterAll, beforeAll, expect, it } from "vitest";
import { createTestDatabase, type TestDatabase } from "./harness";

let t: TestDatabase;

beforeAll(async () => {
  t = await createTestDatabase();
});

afterAll(async () => {
  await t.db.close();
});

async function salesPeople() {
  await t.actAs("sales");
  const { rows } = await t.db.query<{ id: string }>(
    "select id from public.sales_people()",
  );
  return rows.map((row) => row.id);
}

it("lists sales people, not office staff or the site team", async () => {
  const ids = await salesPeople();

  expect(ids).toContain(t.profileIds.md);
  expect(ids).toContain(t.profileIds.director);
  expect(ids).toContain(t.profileIds.sales);
  expect(ids).not.toContain(t.profileIds.accounts);
  expect(ids).not.toContain(t.profileIds.support);
  expect(ids).not.toContain(t.profileIds.site);
});

it("leaves out someone who has left", async () => {
  await t.actAs(null);
  await t.db.query("update public.profiles set active = false where id = $1", [
    t.profileIds.bd,
  ]);

  expect(await salesPeople()).not.toContain(t.profileIds.bd);
});
