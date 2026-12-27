import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { JobRole } from "@/lib/auth/job-role";
import { createTestDatabase, type TestDatabase } from "./harness";

// "Others can report to them": a ticked salesperson approves leave first, then the MD.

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

const reportTo = (person: JobRole, lead: JobRole) =>
  query(null, "update public.profiles set reports_to = $1 where id = $2", [
    t.profileIds[lead],
    t.profileIds[person],
  ]);

beforeAll(async () => {
  t = await createTestDatabase();
});

afterAll(async () => {
  await t.close();
});

describe("reporting to a ticked salesperson", () => {
  it("is refused until the tick is on", async () => {
    await expect(reportTo("designer", "sales")).rejects.toThrow(
      /cannot report to/,
    );
  });

  it("sends leave to them, then the MD", async () => {
    await query(
      "md",
      "update public.profiles set takes_reports = true where id = $1",
      [t.profileIds.sales],
    );
    await reportTo("designer", "sales");
    const [{ id }] = await query<{ id: string }>(
      "designer",
      `insert into public.leave_requests (leave_type, starts_on, ends_on, reason)
       values ('annual', '2027-01-11', '2027-01-11', 'Family trip') returning id`,
    );
    await query("sales", "select public.decide_leave($1, true, 'ok')", [id]);

    const steps = await query(
      null,
      `select approver_id, approver_role, decision from public.leave_approval_steps
       where request_id = $1 order by position`,
      [id],
    );
    expect(steps).toEqual([
      {
        approver_id: t.profileIds.sales,
        approver_role: null,
        decision: "approved",
      },
      { approver_id: null, approver_role: "md", decision: null },
    ]);
  });
});
