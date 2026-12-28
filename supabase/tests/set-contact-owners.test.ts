import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { JobRole } from "@/lib/auth/job-role";
import { createTestDatabase, type TestDatabase } from "./harness";

// Choosing a customer's salespeople on Edit: the MD or a Sales Director, up to two.

let t: TestDatabase;
let contactId: string;

async function query<T>(
  who: JobRole | null,
  sql: string,
  params: unknown[] = [],
) {
  await t.actAs(who);
  const { rows } = await t.db.query<T>(sql, params);
  return rows;
}

const choose = (who: JobRole, owners: JobRole[]) =>
  query(who, "select public.set_contact_owners($1, $2)", [
    contactId,
    owners.map((role) => t.profileIds[role]),
  ]);

const owners = async () =>
  (
    await query<{ profile_id: string }>(
      null,
      "select profile_id from public.contact_owners where contact_id = $1",
      [contactId],
    )
  )
    .map((row) => row.profile_id)
    .sort();

const ids = (...roles: JobRole[]) =>
  roles.map((role) => t.profileIds[role]).sort();

beforeAll(async () => {
  t = await createTestDatabase();
  const [company] = await query<{ id: string }>(
    null,
    "insert into public.companies (name) values ('Sample Sdn Bhd') returning id",
  );
  [{ id: contactId }] = await query<{ id: string }>(
    null,
    "insert into public.contacts (company_id, name, mobile) values ($1, 'Sample', '60120000009') returning id",
    [company.id],
  );
});

afterAll(async () => {
  await t.close();
});

describe("choosing a customer's salespeople", () => {
  it("lets the MD choose two and then change to one", async () => {
    await choose("md", ["director", "sales"]);
    expect(await owners()).toEqual(ids("director", "sales"));
    await choose("director", ["director"]);
    expect(await owners()).toEqual(ids("director"));
  });

  it("refuses a salesperson and more than two, keeping the old choice", async () => {
    await expect(choose("sales", ["sales"])).rejects.toThrow(/Only the MD/);
    await expect(choose("md", ["md", "director", "sales"])).rejects.toThrow(
      /at most two/,
    );
    expect(await owners()).toEqual(ids("director"));
  });
});
