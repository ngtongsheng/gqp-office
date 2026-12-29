import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createTestDatabase, type TestDatabase } from "./harness";

let t: TestDatabase;

beforeAll(async () => {
  t = await createTestDatabase();
});

afterAll(async () => {
  await t.close();
});

const add = (name: string, mobile: string, owners: string[] | null) =>
  t.db.query("select public.add_company($1, $2, $3)", [
    { name, company_type: "designer", rating: 3, postcode: "50450" },
    [{ name: "Joyce", mobile, title: null }],
    owners,
  ]);

const ownersOf = async (company: string) => {
  await t.actAs(null);
  const { rows } = await t.db.query<{ profile_id: string }>(
    `select o.profile_id from public.contact_owners o
     join public.contacts c on c.id = o.contact_id
     join public.companies co on co.id = c.company_id
     where co.name = $1`,
    [company],
  );
  return rows.map((row) => row.profile_id).sort();
};

describe("add_company", () => {
  it("makes a salesperson the salesperson of everyone they add", async () => {
    await t.actAs("sales");
    await add("Mine", "60123456701", null);
    expect(await ownersOf("Mine")).toEqual([t.profileIds.sales]);
  });

  it("lets a director choose two salespeople", async () => {
    const chosen = [t.profileIds.sales, t.profileIds.bd].sort();
    await t.actAs("director");
    await add("Shared", "60123456702", chosen);
    expect(await ownersOf("Shared")).toEqual(chosen);
  });

  it("saves nothing when a mobile number is already taken", async () => {
    await t.actAs("sales");
    await expect(add("Clash", "60123456701", null)).rejects.toThrow();
    await t.actAs(null);
    const { rows } = await t.db.query(
      "select 1 from public.companies where name = 'Clash'",
    );
    expect(rows).toEqual([]);
  });
});
