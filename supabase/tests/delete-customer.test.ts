import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { JobRole } from "@/lib/auth/job-role";
import { createTestDatabase, type TestDatabase } from "./harness";

// Delete on a customer's page: admins only (the MD here), and never one with a project.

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

async function addCustomer(name: string, mobile: string) {
  const [company] = await query<{ id: string }>(
    null,
    "insert into public.companies (name) values ($1) returning id",
    [`${name} Sdn Bhd`],
  );
  const [contact] = await query<{ id: string }>(
    null,
    "insert into public.contacts (company_id, name, mobile) values ($1, $2, $3) returning id",
    [company.id, name, mobile],
  );
  await query(
    null,
    "insert into public.contact_owners (contact_id, profile_id) values ($1, $2)",
    [contact.id, t.profileIds.sales],
  );
  await query(
    null,
    `insert into public.activities (contact_id, owner_id, type, purpose, starts_at)
     values ($1, $2, 'call', 'Say hello', now())`,
    [contact.id, t.profileIds.sales],
  );
  return contact.id;
}

const remove = (who: JobRole, id: string) =>
  query(who, "select public.delete_customer($1)", [id]);

const left = async () =>
  (
    await query<{ name: string }>(
      null,
      "select name from public.companies order by name",
    )
  ).map((row) => row.name);

beforeAll(async () => {
  t = await createTestDatabase();
});

afterAll(async () => {
  await t.close();
});

describe("deleting a customer", () => {
  it("is for admins only", async () => {
    const id = await addCustomer("Keep", "60120000001");
    await expect(remove("sales", id)).rejects.toThrow(/Only an admin/);
  });

  it("removes the customer, their calls and the company left empty", async () => {
    const id = await addCustomer("Testing", "60120000002");
    await remove("md", id);
    expect(await left()).toEqual(["Keep Sdn Bhd"]);
  });

  it("refuses a customer with a project", async () => {
    const id = await addCustomer("Busy", "60120000003");
    await query(
      null,
      "insert into public.projects (contact_id, name, lead_source, pic_id) values ($1, 'Office', 'referral', $2)",
      [id, t.profileIds.sales],
    );
    await expect(remove("md", id)).rejects.toThrow(/has records/);
  });
});

describe("delete_company", () => {
  const removeCompany = async (who: JobRole, contact: string) => {
    const [row] = await query<{ company_id: string }>(
      null,
      "select company_id from public.contacts where id = $1",
      [contact],
    );
    return query(who, "select public.delete_company($1)", [row.company_id]);
  };

  it("takes the company and its people, for an admin only", async () => {
    const contact = await addCustomer("Whole", "60120000009");

    await expect(removeCompany("sales", contact)).rejects.toThrow("admin");
    await removeCompany("md", contact);

    expect(await left()).not.toContain("Whole Sdn Bhd");
  });
});
