"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requirePage } from "@/lib/auth/require-page";
import { getTeamDirectory } from "@/lib/auth/team-directory";
import { textField } from "@/lib/form/form-fields";
import { createClient } from "@/lib/supabase/server";
import type { DuplicateContact } from "./actions";
import { newCompanySchema, parsePeople } from "./add-company-schema";
import { canAddContact, canSetAccountType } from "./contact-access";
import { salespeopleSchema } from "./schemas";

export type AddCompanyResult = {
  error: string | null;
  /** A keyed-in number that someone already has. */
  duplicate: DuplicateContact | null;
};

const fail = (error: string): AddCompanyResult => ({ error, duplicate: null });
const TRY_AGAIN = "Could not save the company. Try again.";

const takenRows = z.array(
  z.object({
    id: z.string(),
    name: z.string(),
    companies: z.object({ name: z.string() }),
    contact_owners: z.array(z.object({ profile_id: z.string() })),
  }),
);

/** Saves a new company with its people, all together or not at all. */
export async function addCompany(
  formData: FormData,
): Promise<AddCompanyResult> {
  const me = await requirePage("cust");
  if (!canAddContact(me.jobRole)) {
    return fail("Your role can view customers but not change them.");
  }
  // The MD and Sales Director choose the account type and salespeople.
  const chooses = canSetAccountType(me.jobRole);

  const parsed = newCompanySchema.safeParse({
    company: {
      name: textField(formData, "name"),
      companyType: textField(formData, "companyType"),
      rating: textField(formData, "rating"),
      accountType: chooses ? textField(formData, "accountType") : "",
      passedBy: chooses ? textField(formData, "passedBy") : "",
      address: textField(formData, "address"),
      notes: textField(formData, "notes"),
    },
    location: {
      postcode: textField(formData, "postcode"),
      city: textField(formData, "city"),
      state: textField(formData, "state"),
      shareMode: chooses ? textField(formData, "shareMode") : "",
    },
  });
  if (!parsed.success) {
    return fail(parsed.error.issues[0]?.message ?? "Check the details.");
  }

  let owners: string[] | null = null;
  if (chooses) {
    const chosen = salespeopleSchema.safeParse(formData.getAll("salesperson"));
    if (!chosen.success || chosen.data.length === 0) {
      return fail("Choose Salesperson 1.");
    }
    owners = chosen.data;
  }

  const mobiles = formData.getAll("personMobile");
  const titles = formData.getAll("personTitle");
  const people = parsePeople(
    formData.getAll("personName").map((name, row) => ({
      name: String(name),
      mobile: String(mobiles[row] ?? ""),
      title: String(titles[row] ?? ""),
    })),
  );
  if (!people.people) return fail(people.error);

  const supabase = await createClient();
  const { data: takenData, error: takenError } = await supabase
    .from("contacts")
    .select("id, name, companies(name), contact_owners(profile_id)")
    .in(
      "mobile",
      people.people.map((person) => person.mobile),
    )
    .limit(1);
  if (takenError) {
    console.error("Could not check the mobile numbers", takenError);
    return fail(TRY_AGAIN);
  }
  const [taken] = takenRows.parse(takenData);
  if (taken) {
    const ownerIds = taken.contact_owners.map((owner) => owner.profile_id);
    const team = await getTeamDirectory();
    return {
      error: null,
      duplicate: {
        contactId: taken.id,
        name: taken.name,
        companyName: taken.companies.name,
        ownerNames: ownerIds.map(
          (id) => team.find((member) => member.id === id)?.name ?? "Unnamed",
        ),
        ownedByMe: ownerIds.includes(me.id),
      },
    };
  }

  const { company, location } = parsed.data;
  const { error } = await supabase.rpc("add_company", {
    company: {
      name: company.name,
      company_type: company.companyType,
      rating: company.rating,
      account_type: company.accountType,
      passed_by: company.passedBy,
      address: company.address,
      notes: company.notes,
      postcode: location.postcode,
      city: location.city,
      state: location.state,
      // Only means something with a second salesperson.
      share_mode: owners?.length === 2 ? location.shareMode : null,
    },
    people: people.people,
    owners,
  });
  if (error?.code === "23505") {
    return fail(
      error.message.includes("companies_name_key")
        ? "A company with that name already exists. Open it and click Add person."
        : "Another customer already uses one of those mobile numbers.",
    );
  }
  if (error) {
    console.error("Could not add the company", error);
    return fail(TRY_AGAIN);
  }

  revalidatePath("/customers");
  return { error: null, duplicate: null };
}
