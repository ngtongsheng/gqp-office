import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { JobRole } from "@/lib/auth/job-role";
import { createTestDatabase, type TestDatabase } from "./harness";

// Payment is checked per delivery.

let t: TestDatabase;
let jobId: string;

async function query<T>(
  who: JobRole | null,
  sql: string,
  params: unknown[] = [],
) {
  await t.actAs(who);
  const { rows } = await t.db.query<T>(sql, params);
  return rows;
}

const tick = (who: JobRole) =>
  query(who, "select public.set_do_payment_checked($1, true)", [jobId]);

beforeAll(async () => {
  t = await createTestDatabase();
  const [{ id: mofId }] = await query<{ id: string }>(
    null,
    `insert into public.mofs (mof_no, loa_date, salesperson_id, company_name, project_name, scope,
       contract_sum)
     values ('P0003', '2026-11-01', $1, 'Sample', 'Office', 's_and_l', 1000) returning id`,
    [t.profileIds.sales],
  );
  [{ id: jobId }] = await query<{ id: string }>(
    null,
    `insert into public.jobs (mof_id, job_type, status, scheduled_on, ends_on)
     values ($1, 'delivery', 'scheduled', '2026-12-01', '2026-12-01') returning id`,
    [mofId],
  );
  await query(
    null,
    "insert into public.delivery_orders (mof_id, job_id) values ($1, $2)",
    [mofId, jobId],
  );
});

afterAll(async () => {
  await t.close();
});

describe("payment check on a DO", () => {
  it("refuses a salesperson and Sales support", async () => {
    await expect(tick("sales")).rejects.toThrow(/cannot tick/);
    await expect(tick("ssup")).rejects.toThrow(/cannot tick/);
  });

  it("is ticked by HR & Accounts", async () => {
    await tick("accounts");
    const rows = await query(
      null,
      "select payment_checked from public.delivery_orders",
    );
    expect(rows).toEqual([{ payment_checked: true }]);
  });
});
