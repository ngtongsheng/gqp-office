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

  it("replaces what was received with the typed amount", async () => {
    await t.actAs("md");
    await save({ received: 80 });
    await save({ received: 30 });

    await t.actAs(null);
    const { rows } = await t.db.query(
      "select amount::float8 as amount from public.payments where mof_id = $1",
      [id],
    );
    expect(rows).toEqual([{ amount: 30 }]);
  });

  it("refuses a quantity on an MOF without exactly one product", async () => {
    await t.actAs("md");
    await expect(save({ qty: 12 })).rejects.toThrow("quantity");
  });

  it("keeps the typed Unijoy m2 of an MOF without products", async () => {
    await t.actAs("md");
    await save({ unijoy_m2: 120 });
    await save({ unijoy_m2: 90 });

    await t.actAs(null);
    const { rows } = await t.db.query(
      "select supplier, area_m2::float8 as area from public.mof_lines where mof_id = $1",
      [id],
    );
    expect(rows).toEqual([{ supplier: "Unijoy", area: 90 }]);
  });

  it("moves the progress for the MD, not for HR & Accounts", async () => {
    await t.actAs("accounts");
    await expect(save({ site_stage: "delivered" })).rejects.toThrow(
      "site stage",
    );

    await t.actAs("md");
    await save({ site_stage: "delivered" });

    await t.actAs(null);
    const { rows } = await t.db.query(
      "select site_stage from public.mofs where id = $1",
      [id],
    );
    expect(rows).toEqual([{ site_stage: "delivered" }]);
  });

  it("refuses a salesperson", async () => {
    await t.actAs("sales");
    await expect(save({ customer_name: "Me" })).rejects.toThrow();
  });
});
