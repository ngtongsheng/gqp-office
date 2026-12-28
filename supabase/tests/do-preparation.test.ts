import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { JobRole } from "@/lib/auth/job-role";
import { createTestDatabase, type TestDatabase } from "./harness";

// Sales support prepares a DO: its items and delivery details, and nothing else.

let t: TestDatabase;
let mofId: string;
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

const saveDetails = (who: JobRole) =>
  query(
    who,
    "select public.save_delivery_details($1, '1 Sample Road', 'Site Person', '012', null, 'PO-1')",
    [jobId],
  );

const saveItems = (who: JobRole) =>
  query(who, "select public.replace_delivery_order_lines($1, $2, 'Tiles')", [
    jobId,
    JSON.stringify([
      {
        product: "Carpet Tile",
        code: "C1",
        description: "Tiles",
        batch: "B1",
        unit: "Box",
        qty: 2,
        covers: "50x50",
      },
    ]),
  ]);

beforeAll(async () => {
  t = await createTestDatabase();
  [{ id: mofId }] = await query<{ id: string }>(
    null,
    `insert into public.mofs (mof_no, loa_date, salesperson_id, company_name, project_name, scope,
       contract_sum)
     values ('P0002', '2026-11-01', $1, 'Sample', 'Office', 's_and_l', 1000) returning id`,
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

describe("preparing a DO", () => {
  it("lets Sales support save the items", async () => {
    await saveItems("ssup");
    const rows = await query(
      null,
      "select batch, covers from public.delivery_order_lines",
    );
    expect(rows).toEqual([{ batch: "B1", covers: "50x50" }]);
  });

  it("lets Sales support fill in the delivery details on the MOF", async () => {
    await saveDetails("ssup");
    const [mof] = await query(
      null,
      "select site_contact_name, loa_no from public.mofs where id = $1",
      [mofId],
    );
    expect(mof).toEqual({ site_contact_name: "Site Person", loa_no: "PO-1" });
  });

  it("keeps the rest of the DO from Sales support", async () => {
    await expect(
      query("ssup", "update public.delivery_orders set is_final = true"),
    ).rejects.toThrow(/only change the items/);
  });

  it("refuses a salesperson", async () => {
    await expect(saveDetails("sales")).rejects.toThrow(/cannot prepare/);
  });
});
