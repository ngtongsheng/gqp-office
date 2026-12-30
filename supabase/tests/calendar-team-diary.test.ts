import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { JobRole } from "@/lib/auth/job-role";
import { createTestDatabase, type TestDatabase } from "./harness";

// A director sees their own team and site, not the other director's; everyone else sees all.

let t: TestDatabase;

async function query<T>(
  who: JobRole | null,
  sql: string,
  params: unknown[] = [],
) {
  await t.actAs(who);
  const { rows } = await t.db.query<T>(sql, params);
  return rows;
}

const diary = (who: JobRole) =>
  query(
    who,
    `select company_name, contact_name, purpose
     from public.team_diary('2026-12-01', '2027-01-01')`,
  );

beforeAll(async () => {
  t = await createTestDatabase();
  const [{ id: companyId }] = await query<{ id: string }>(
    null,
    "insert into public.companies (name) values ('Sample') returning id",
  );
  const [{ id: contactId }] = await query<{ id: string }>(
    null,
    `insert into public.contacts (company_id, name, mobile)
     values ($1, 'Ali', '60123456789') returning id`,
    [companyId],
  );
  await query(
    null,
    "update public.profiles set reports_to = $1 where id = $2",
    [t.profileIds.director, t.profileIds.sales],
  );
  // Own salesperson, the other director, and the MD.
  for (const owner of [t.profileIds.sales, t.profileIds.bd, t.profileIds.md]) {
    await query(
      null,
      `insert into public.activities (contact_id, owner_id, type, purpose, starts_at)
       values ($1, $2, 'visit', 'Measure', '2026-12-10')`,
      [contactId, owner],
    );
  }
});

afterAll(async () => {
  await t.close();
});

describe("the team's week", () => {
  it("shows a director their team's diary only, without the customer's details", async () => {
    expect(await diary("director")).toEqual([
      { company_name: "Sample", contact_name: "", purpose: "" },
    ]);
  });

  it("leaves the other director off a director's calendar", async () => {
    const people = await query<{ id: string }>(
      "director",
      "select id from public.calendar_people()",
    );
    const ids = people.map((person) => person.id);
    expect(ids).toContain(t.profileIds.sales);
    expect(ids).toContain(t.profileIds.site);
    expect(ids).not.toContain(t.profileIds.bd);
  });

  it("names the team for a salesperson too", async () => {
    const people = await query(
      "sales",
      "select id from public.calendar_people()",
    );
    expect(people.length).toBeGreaterThan(1);
  });
});
