import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { JobRole } from "@/lib/auth/job-role";
import { createTestDatabase, type TestDatabase } from "./harness";

let t: TestDatabase;

async function ids(who: JobRole) {
  await t.actAs(who);
  const { rows } = await t.db.query<{ id: string }>(
    "select id from public.team_performance_people()",
  );
  return rows.map((row) => row.id).sort();
}

beforeAll(async () => {
  t = await createTestDatabase();
  await t.actAs(null);
  await t.db.query("update public.profiles set reports_to = $1 where id = $2", [
    t.profileIds.director,
    t.profileIds.sales,
  ]);
});

afterAll(async () => {
  await t.close();
});

describe("team_performance_people", () => {
  it("gives a director themself and their salespeople only", async () => {
    expect(await ids("director")).toEqual(
      [t.profileIds.director, t.profileIds.sales].sort(),
    );
  });

  it("gives a salesperson nothing", async () => {
    expect(await ids("sales")).toEqual([]);
  });
});
