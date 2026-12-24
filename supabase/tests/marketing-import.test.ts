import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import type { ImportPlan } from "@/app/(app)/marketing/marketing-excel-plan";
import { applyMarketingImport } from "@/app/(app)/marketing/marketing-excel-store";
import type { JobRole } from "@/lib/auth/job-role";
import type { createClient } from "@/lib/supabase/server";
import { createTestDatabase, type TestDatabase } from "./harness";

// Audit A6: a marketing Excel import is saved whole or not at all. The tests go through the app's
// own applyMarketingImport, so its payload and argument names are checked against the function.

type Supabase = Awaited<ReturnType<typeof createClient>>;

const TABLES = [
  "marketing_categories",
  "marketing_vendors",
  "marketing_events",
  "marketing_event_costs",
  "marketing_expenses",
  "marketing_prepaid_entries",
  "marketing_giveaways",
] as const;
type Table = (typeof TABLES)[number];

const FOLDER = "11111111-1111-4111-8111-111111111111";
const EXPO = "22222222-2222-4222-8222-222222222222";
const NEW_CATEGORY = "33333333-3333-4333-8333-333333333333";
const NEW_EVENT = "44444444-4444-4444-8444-444444444444";

let t: TestDatabase;

/** Sends the function call to the test database the way the API does, by argument name. */
const client = {
  rpc: async (name: string, args: Record<string, unknown>) => {
    const keys = Object.keys(args);
    const named = keys.map((key, i) => `${key} => $${i + 1}`).join(", ");
    try {
      await t.db.query(
        `select public.${name}(${named})`,
        keys.map((key) =>
          typeof args[key] === "object" ? JSON.stringify(args[key]) : args[key],
        ),
      );
      return { error: null };
    } catch (error) {
      return { error };
    }
  },
} as unknown as Supabase;

beforeAll(async () => {
  t = await createTestDatabase();
});

afterAll(async () => {
  await t.close();
});

beforeEach(async () => {
  await t.actAs(null);
  for (const table of TABLES.toReversed()) {
    await t.db.exec(`delete from public.${table}`);
  }
  await t.actAs("marketing");
  await t.db.exec(`
    insert into public.marketing_categories (id, name, sort_order) values ('${FOLDER}', 'Folder', 4);
    insert into public.marketing_vendors (name, phone) values ('Print Co', '012');
    insert into public.marketing_events (id, name, venue) values ('${EXPO}', 'Expo', 'Old hall');
    insert into public.marketing_event_costs (event_id, cost_group, rate) values ('${EXPO}', 'Old cost', 5);
    insert into public.marketing_expenses (category_id, description, vendor_id, amount, amount_rm)
      select '${FOLDER}', 'Old expense', id, 5, 5 from public.marketing_vendors;
    insert into public.marketing_prepaid_entries (vendor_id, kind, amount_rm)
      select id, 'top_up', 5 from public.marketing_vendors;
    insert into public.marketing_giveaways (item, given_to) values ('Old item', 'Old client');
  `);
});

async function rowsOf(table: Table) {
  await t.actAs(null);
  const { rows } = await t.db.query<Record<string, unknown>>(
    `select * from public.${table} order by id`,
  );
  return rows;
}

async function everything() {
  const all: Partial<Record<Table, unknown[]>> = {};
  for (const table of TABLES) all[table] = await rowsOf(table);
  return all;
}

async function valuesOf(table: Table, column: string) {
  return (await rowsOf(table)).map((row) => row[column]).toSorted();
}

async function runImport(jobRole: JobRole, plan: ImportPlan, replace: boolean) {
  await t.actAs(jobRole);
  return (await applyMarketingImport(client, plan, replace)).error;
}

const ALL_FOUND = {
  expenses: true,
  events: true,
  prepaid: true,
  giveaways: true,
};

const expense: ImportPlan["expenses"][number] = {
  id: null,
  spentOn: "2026-03-05",
  categoryId: NEW_CATEGORY,
  description: "Brochures",
  vendor: "Paper House",
  invoiceRef: "INV-1",
  currency: "USD",
  amount: 10.5,
  amountRm: 47.25,
  eventId: NEW_EVENT,
  paymentMethod: "cash",
  remarks: "Rush job",
};

const prepaid: ImportPlan["prepaid"][number] = {
  id: null,
  entryOn: "2026-03-06",
  vendor: "Book Maker",
  kind: "deduction",
  description: "Client - project",
  foreignCurrency: "EUR",
  foreignAmount: 20,
  amountRm: 98.4,
  mofRef: "MOF-9",
  marketingFoc: true,
  remarks: "Second set",
};

/** A plan that writes to every table and fills every field. */
const fullPlan = (overrides: Partial<ImportPlan> = {}): ImportPlan => ({
  newCategories: [{ id: NEW_CATEGORY, name: "Brochure" }],
  events: [
    {
      id: EXPO,
      name: "Expo",
      isNew: false,
      details: {
        startsOn: "2026-05-01",
        endsOn: "2026-05-03",
        venue: "New hall",
        budget: 9000,
        notes: "Corner booth",
      },
    },
    {
      id: NEW_EVENT,
      name: "Open day",
      isNew: true,
      details: {
        startsOn: "2026-06-01",
        endsOn: "2026-06-02",
        venue: "Showroom",
        budget: 1500,
        notes: "Invite only",
      },
    },
  ],
  costs: [
    {
      id: null,
      eventId: NEW_EVENT,
      costGroup: "Booth",
      description: "Backdrop",
      supplierRef: "Q-7",
      foreignAmount: "RMB 2700",
      rate: 120.5,
      unit: "pc",
      qty: 2,
      remarks: "Reusable",
    },
  ],
  expenses: [expense],
  prepaid: [prepaid],
  giveaways: [
    {
      id: null,
      givenOn: "2026-03-07",
      supplier: "Gift Shop",
      invoiceNo: "G-1",
      item: "Tote bag",
      givenTo: "Client A",
      qty: 3,
      unitCost: 4.5,
    },
  ],
  found: ALL_FOUND,
  errors: [],
  ...overrides,
});

describe("import_marketing", () => {
  it("saves every field the app sends", async () => {
    expect(await runImport("marketing", fullPlan(), true)).toBeNull();

    await t.actAs(null);
    const { rows: categories } = await t.db.query(
      "select id, name, sort_order from public.marketing_categories order by sort_order",
    );
    expect(categories).toEqual([
      { id: FOLDER, name: "Folder", sort_order: 4 },
      { id: NEW_CATEGORY, name: "Brochure", sort_order: 5 },
    ]);

    const { rows: events } = await t.db.query(
      `select id, name, starts_on::text, ends_on::text, venue, budget, notes
       from public.marketing_events order by starts_on`,
    );
    expect(events).toEqual([
      {
        id: EXPO,
        name: "Expo",
        starts_on: "2026-05-01",
        ends_on: "2026-05-03",
        venue: "New hall",
        budget: "9000.00",
        notes: "Corner booth",
      },
      {
        id: NEW_EVENT,
        name: "Open day",
        starts_on: "2026-06-01",
        ends_on: "2026-06-02",
        venue: "Showroom",
        budget: "1500.00",
        notes: "Invite only",
      },
    ]);

    const { rows: costs } = await t.db.query(
      `select event_id, cost_group, description, supplier_ref, foreign_amount, rate, unit, qty,
         total, remarks
       from public.marketing_event_costs`,
    );
    expect(costs).toEqual([
      {
        event_id: NEW_EVENT,
        cost_group: "Booth",
        description: "Backdrop",
        supplier_ref: "Q-7",
        foreign_amount: "RMB 2700",
        rate: "120.50",
        unit: "pc",
        qty: "2.00",
        total: "241.00",
        remarks: "Reusable",
      },
    ]);

    const { rows: expenses } = await t.db.query(
      `select e.spent_on::text, e.category_id, e.description, v.name as vendor, e.invoice_ref,
         e.currency, e.amount, e.amount_rm, e.event_id, e.payment_method, e.remarks, e.created_by
       from public.marketing_expenses e join public.marketing_vendors v on v.id = e.vendor_id`,
    );
    expect(expenses).toEqual([
      {
        spent_on: "2026-03-05",
        category_id: NEW_CATEGORY,
        description: "Brochures",
        vendor: "Paper House",
        invoice_ref: "INV-1",
        currency: "USD",
        amount: "10.50",
        amount_rm: "47.25",
        event_id: NEW_EVENT,
        payment_method: "cash",
        remarks: "Rush job",
        created_by: t.profileIds.marketing,
      },
    ]);

    const { rows: entries } = await t.db.query(
      `select p.entry_on::text, v.name as vendor, p.kind, p.description, p.foreign_currency,
         p.foreign_amount, p.amount_rm, p.mof_ref, p.marketing_foc, p.remarks
       from public.marketing_prepaid_entries p
       join public.marketing_vendors v on v.id = p.vendor_id`,
    );
    expect(entries).toEqual([
      {
        entry_on: "2026-03-06",
        vendor: "Book Maker",
        kind: "deduction",
        description: "Client - project",
        foreign_currency: "EUR",
        foreign_amount: "20.00",
        amount_rm: "98.40",
        mof_ref: "MOF-9",
        marketing_foc: true,
        remarks: "Second set",
      },
    ]);

    const { rows: giveaways } = await t.db.query(
      `select given_on::text, supplier, invoice_no, item, given_to, qty, unit_cost, total
       from public.marketing_giveaways`,
    );
    expect(giveaways).toEqual([
      {
        given_on: "2026-03-07",
        supplier: "Gift Shop",
        invoice_no: "G-1",
        item: "Tote bag",
        given_to: "Client A",
        qty: 3,
        unit_cost: "4.50",
        total: "13.50",
      },
    ]);
  });

  it("adds on top without removing anything in add mode", async () => {
    expect(await runImport("support", fullPlan(), false)).toBeNull();
    expect(await valuesOf("marketing_expenses", "description")).toEqual([
      "Brochures",
      "Old expense",
    ]);
    expect(await valuesOf("marketing_event_costs", "cost_group")).toEqual([
      "Booth",
      "Old cost",
    ]);
    expect(await valuesOf("marketing_prepaid_entries", "kind")).toEqual([
      "deduction",
      "top_up",
    ]);
    expect(await valuesOf("marketing_giveaways", "item")).toEqual([
      "Old item",
      "Tote bag",
    ]);
  });

  it.each([
    ["expenses", "marketing_expenses"],
    ["events", "marketing_event_costs"],
    ["prepaid", "marketing_prepaid_entries"],
    ["giveaways", "marketing_giveaways"],
  ] as const)(
    "clears only the %s lines when the file has only that sheet",
    async (kind, table) => {
      const before = await everything();
      const plan = fullPlan({
        newCategories: [],
        events: [],
        costs: [],
        expenses: [],
        prepaid: [],
        giveaways: [],
        found: {
          expenses: false,
          events: false,
          prepaid: false,
          giveaways: false,
          [kind]: true,
        },
      });
      expect(await runImport("md", plan, true)).toBeNull();
      expect(await everything()).toEqual({ ...before, [table]: [] });
    },
  );

  it("leaves an event's details alone when the file has none for it", async () => {
    const plan = fullPlan({
      events: [
        { id: EXPO, name: "Expo", isNew: false, details: null },
        { id: NEW_EVENT, name: "Open day", isNew: true, details: null },
      ],
    });
    const [before] = await rowsOf("marketing_events");
    expect(await runImport("marketing", plan, false)).toBeNull();
    const after = await rowsOf("marketing_events");
    expect(after).toHaveLength(2);
    expect(after.find((row) => row.id === EXPO)).toEqual(before);
  });

  it.each([
    ["add", false],
    ["replace", true],
  ])(
    "changes nothing in %s mode when the last give-away is bad",
    async (_mode, replace) => {
      const before = await everything();
      const plan = fullPlan();
      plan.giveaways.push({ ...plan.giveaways[0], qty: 0 });
      expect(await runImport("marketing", plan, replace)).toMatchObject({
        code: "23514",
      });
      expect(await everything()).toEqual(before);
    },
  );

  it("matches vendors and categories whatever the case", async () => {
    const plan = fullPlan({
      // Someone added "Folder" after the app read the category list.
      newCategories: [{ id: NEW_CATEGORY, name: "FOLDER" }],
      expenses: [
        { ...expense, vendor: "PRINT CO" },
        { ...expense, vendor: "Paper House" },
        { ...expense, vendor: "paper house" },
      ],
      prepaid: [{ ...prepaid, vendor: "print co" }],
    });
    expect(await runImport("ssup", plan, true)).toBeNull();

    expect(await valuesOf("marketing_categories", "name")).toEqual(["Folder"]);
    expect(await valuesOf("marketing_vendors", "name")).toEqual([
      "Paper House",
      "Print Co",
    ]);
    await t.actAs(null);
    const { rows } = await t.db.query(
      `select e.category_id, v.name, count(*)::int as lines
       from public.marketing_expenses e join public.marketing_vendors v on v.id = e.vendor_id
       group by e.category_id, v.name order by v.name`,
    );
    expect(rows).toEqual([
      { category_id: FOLDER, name: "Paper House", lines: 2 },
      { category_id: FOLDER, name: "Print Co", lines: 1 },
    ]);
  });

  it.each<JobRole>(["accounts", "sales"])(
    "refuses %s and changes nothing",
    async (jobRole) => {
      const before = await everything();
      expect(await runImport(jobRole, fullPlan(), true)).toMatchObject({
        code: "42501",
      });
      expect(await everything()).toEqual(before);
    },
  );

  it("can be executed by signed-in users only", async () => {
    await t.actAs(null);
    const { rows } = await t.db.query(
      `select
         has_function_privilege('anon', 'public.import_marketing(jsonb, boolean)', 'execute') as anon,
         has_function_privilege('authenticated', 'public.import_marketing(jsonb, boolean)', 'execute') as signed_in`,
    );
    expect(rows).toEqual([{ anon: false, signed_in: true }]);
  });
});
