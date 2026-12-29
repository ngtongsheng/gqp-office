import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createTestDatabase, type TestDatabase } from "./harness";

// Everybody sees who is on leave, and nothing else about it.

let t: TestDatabase;

beforeAll(async () => {
  t = await createTestDatabase();
  await t.actAs(null);
  // Friday to Monday, approved; and one still waiting.
  await t.db.query(
    `insert into public.leave_requests (person_id, leave_type, starts_on, ends_on, status, decided_at, days)
     values ($1, 'mc', '2027-01-08', '2027-01-11', 'approved', now(), 1),
            ($1, 'annual', '2027-01-13', '2027-01-13', 'pending', null, 1)`,
    [t.profileIds.accounts],
  );
});

afterAll(async () => {
  await t.close();
});

describe("leave on the calendar", () => {
  it("shows a salesperson the approved working days only", async () => {
    await t.actAs("sales");
    const { rows } = await t.db.query(
      `select to_char(day, 'YYYY-MM-DD') as day
       from public.calendar_leave('2027-01-01', '2027-01-31') order by day`,
    );
    expect(rows).toEqual([{ day: "2027-01-08" }, { day: "2027-01-11" }]);
  });
});
