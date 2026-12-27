import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { JobRole } from "@/lib/auth/job-role";
import { createTestDatabase, type TestDatabase } from "./harness";

// Reporting lines to Purchasing: HR & Accounts here reports to Purchasing, who approves first.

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
  await reportTo("accounts", "support");
});

afterAll(async () => {
  await t.close();
});

describe("reporting to Purchasing", () => {
  it("adds the lead as the first approver, who reads and approves it before the MD", async () => {
    const [{ id }] = await query<{ id: string }>(
      "accounts",
      `insert into public.leave_requests (leave_type, starts_on, ends_on, reason)
       values ('annual', '2027-01-11', '2027-01-11', 'Family trip') returning id`,
    );
    const decide = (who: JobRole) =>
      query(who, "select public.decide_leave($1, true, 'ok')", [id]);

    const seen = await query(
      "support",
      "select id from public.leave_requests where id = $1",
      [id],
    );
    expect(seen).toHaveLength(1);

    await decide("support");
    await decide("md");

    const steps = await query(
      null,
      `select approver_id, approver_role, decision from public.leave_approval_steps
       where request_id = $1 order by position`,
      [id],
    );
    expect(steps).toEqual([
      {
        approver_id: t.profileIds.support,
        approver_role: null,
        decision: "approved",
      },
      { approver_id: null, approver_role: "md", decision: "approved" },
    ]);
  });

  it("lets a salesperson report to Purchasing", async () => {
    await expect(reportTo("sales", "support")).resolves.toEqual([]);
  });

  it("lets a Marketing Director report to the MD", async () => {
    await expect(reportTo("bd", "md")).resolves.toEqual([]);
  });
});
