import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createTestDatabase, type TestDatabase } from "./harness";

let t: TestDatabase;
let id: string;

beforeAll(async () => {
  t = await createTestDatabase();
  const { rows } = await t.db.query<{ id: string }>(
    `insert into public.mofs (mof_no, loa_date, salesperson_id, company_name, project_name,
       scope, contract_sum, stage, customer_contact)
     values ('P1', '2026-12-01', $1, 'Co', 'Job', 's_and_l', 100, 'pending_order', 'Ali')
     returning id`,
    [t.profileIds.sales],
  );
  id = rows[0].id;
});

afterAll(async () => {
  await t.close();
});

const save = (cells: Record<string, unknown>) =>
  t.db.query("select public.save_mof_cells($1::jsonb)", [
    JSON.stringify([{ id, ...cells }]),
  ]);

const saved = async () => {
  await t.actAs(null);
  const { rows } = await t.db.query<Record<string, unknown>>(
    `select m.installer_name, m.customer_contact, c.cost::float8 as cost,
       (select count(*)::int from public.mof_changes h where h.mof_id = m.id) as history
     from public.mofs m left join public.mof_costs c on c.mof_id = m.id where m.id = $1`,
    [id],
  );
  return rows[0];
};

describe("save_mof_cells", () => {
  it("changes only the typed cells and records installer and cost", async () => {
    await t.actAs("md");
    await save({ installer_name: "Leong", cost: 60 });

    expect(await saved()).toEqual({
      installer_name: "Leong",
      customer_contact: "Ali",
      cost: 60,
      history: 2,
    });
  });

  it("changes the invoice amount and records it", async () => {
    await t.actAs("md");
    await save({ total: 250 });

    await t.actAs(null);
    const { rows } = await t.db.query(
      "select contract_sum::float8 as total from public.mofs where id = $1",
      [id],
    );
    expect(rows[0]).toEqual({ total: 250 });
  });

  it("refuses a salesperson", async () => {
    await t.actAs("sales");
    await expect(save({ customer_contact: "Me" })).rejects.toThrow();
  });
});
