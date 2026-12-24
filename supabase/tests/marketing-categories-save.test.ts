import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import type { JobRole } from "@/lib/auth/job-role";
import { createTestDatabase, type TestDatabase } from "./harness";

// Audit A5: the category list is saved whole or not at all, and names can swap.

let t: TestDatabase;

beforeAll(async () => {
  t = await createTestDatabase();
});

afterAll(async () => {
  await t.close();
});

type Category = { id: string; name: string };

const folder = { id: crypto.randomUUID(), name: "Folder" };
const wallpaper = { id: crypto.randomUUID(), name: "Wallpaper" };
const printing = { id: crypto.randomUUID(), name: "Printing" };
const starting: Category[] = [folder, wallpaper, printing];

beforeEach(async () => {
  await t.actAs(null);
  await t.db.exec(
    "delete from public.marketing_expenses; delete from public.marketing_categories",
  );
  for (const [index, { id, name }] of starting.entries()) {
    await t.db.query(
      "insert into public.marketing_categories (id, name, sort_order) values ($1, $2, $3)",
      [id, name, index + 1],
    );
  }
});

async function save(jobRole: JobRole, list: Category[]) {
  await t.actAs(jobRole);
  await t.db.query("select public.save_marketing_categories($1)", [
    JSON.stringify(list),
  ]);
}

async function saved() {
  await t.actAs(null);
  const { rows } = await t.db.query<Category>(
    "select id, name from public.marketing_categories order by sort_order",
  );
  return rows;
}

/** Puts an expense under the category, so the database refuses to delete it. */
async function inUse({ id }: Category) {
  await t.actAs("marketing");
  await t.db.query(
    `with vendor as (
       insert into public.marketing_vendors (name) values ($2) returning id
     )
     insert into public.marketing_expenses (category_id, description, vendor_id, amount, amount_rm)
     select $1, 'Sample folders', vendor.id, 450, 450 from vendor`,
    [id, `Vendor ${crypto.randomUUID()}`],
  );
}

describe("save_marketing_categories", () => {
  it("swaps two names", async () => {
    const list = [
      { id: folder.id, name: "Wallpaper" },
      { id: wallpaper.id, name: "Folder" },
      printing,
    ];
    await save("marketing", list);
    expect(await saved()).toEqual(list);
  });

  it("rotates three names, ignoring capitals", async () => {
    const list = [
      { id: folder.id, name: "WALLPAPER" },
      { id: wallpaper.id, name: "printing" },
      { id: printing.id, name: "Folder" },
    ];
    await save("support", list);
    expect(await saved()).toEqual(list);
  });

  it("adds, renames, reorders and deletes in one save", async () => {
    const list = [
      { id: crypto.randomUUID(), name: "Wallpaper" },
      { id: printing.id, name: "Stationery" },
      folder,
    ];
    await save("ssup", list);
    expect(await saved()).toEqual(list);
    await t.actAs(null);
    const { rows } = await t.db.query<{ sort_order: number }>(
      "select sort_order from public.marketing_categories order by sort_order",
    );
    expect(rows.map((row) => row.sort_order)).toEqual([1, 2, 3]);
  });

  it("changes nothing when a category in use would be deleted", async () => {
    await inUse(wallpaper);
    await expect(
      save("md", [
        { id: printing.id, name: "Stationery" },
        folder,
        { id: crypto.randomUUID(), name: "Events" },
      ]),
    ).rejects.toMatchObject({ code: "23503" });
    expect(await saved()).toEqual(starting);
  });

  it("undoes the deletes when two names are the same", async () => {
    await expect(
      save("marketing", [folder, { id: wallpaper.id, name: "FOLDER" }]),
    ).rejects.toMatchObject({ code: "23505" });
    expect(await saved()).toEqual(starting);
  });

  it.each<JobRole>(["accounts", "director", "bd", "sales", "site", "designer"])(
    "refuses %s and changes nothing",
    async (jobRole) => {
      await expect(save(jobRole, [folder])).rejects.toMatchObject({
        code: "42501",
      });
      expect(await saved()).toEqual(starting);
    },
  );

  it("can be executed by signed-in users only", async () => {
    await t.actAs(null);
    const { rows } = await t.db.query<{ anon: boolean; signed_in: boolean }>(
      `select
         has_function_privilege('anon', 'public.save_marketing_categories(jsonb)', 'execute') as anon,
         has_function_privilege('authenticated', 'public.save_marketing_categories(jsonb)', 'execute') as signed_in`,
    );
    expect(rows).toEqual([{ anon: false, signed_in: true }]);
  });
});
