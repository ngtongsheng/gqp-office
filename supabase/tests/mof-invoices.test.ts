import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { JobRole } from "@/lib/auth/job-role";
import { createTestDatabase, type TestDatabase } from "./harness";

// Several invoices per MOF: the MOF's own number and date follow the earliest one.

let t: TestDatabase;
let mofId: string;

async function query<T>(
  who: JobRole | null,
  sql: string,
  params: unknown[] = [],
) {
  await t.actAs(who);
  const { rows } = await t.db.query<T>(sql, params);
  return rows;
}

const add = (who: JobRole, no: string, date: string) =>
  query(
    who,
    "insert into public.mof_invoices (mof_id, invoice_no, invoice_date) values ($1, $2, $3)",
    [mofId, no, date],
  );

const onMof = async () =>
  (
    await query<{ invoice_no: string | null; invoice_date: string | null }>(
      null,
      "select invoice_no, invoice_date::text from public.mofs where id = $1",
      [mofId],
    )
  )[0];

beforeAll(async () => {
  t = await createTestDatabase();
  [{ id: mofId }] = await query<{ id: string }>(
    null,
    `insert into public.mofs (mof_no, loa_date, salesperson_id, company_name, project_name, scope,
       contract_sum, invoice_no, invoice_date)
     values ('P0001', '2026-11-01', $1, 'Sample', 'Office', 's_and_l', 1000, 'INV-1', '2026-11-05')
     returning id`,
    [t.profileIds.sales],
  );
});

afterAll(async () => {
  await t.close();
});

describe("invoices on a MOF", () => {
  it("lists a number keyed on the MOF as its first invoice", async () => {
    const rows = await query(
      "sales",
      "select invoice_no from public.mof_invoices",
    );
    expect(rows).toEqual([{ invoice_no: "INV-1" }]);
  });

  it("follows the earliest invoice, and empties when all are removed", async () => {
    await add("accounts", "INV-2", "2026-12-01");
    expect(await onMof()).toEqual({
      invoice_no: "INV-1",
      invoice_date: "2026-11-05",
    });
    // Saving the MOF form without the old boxes must not change them.
    await query(
      "md",
      "update public.mofs set invoice_no = null, invoice_date = null where id = $1",
      [mofId],
    );
    expect((await onMof()).invoice_no).toBe("INV-1");

    await query(
      "accounts",
      "delete from public.mof_invoices where invoice_no = 'INV-1'",
    );
    expect((await onMof()).invoice_no).toBe("INV-2");
    await query("accounts", "delete from public.mof_invoices");
    expect(await onMof()).toEqual({ invoice_no: null, invoice_date: null });
  });

  it("cannot be added by a salesperson", async () => {
    await expect(add("sales", "INV-9", "2026-12-01")).rejects.toThrow(
      /row-level security/,
    );
  });
});
