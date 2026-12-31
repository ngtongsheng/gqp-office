"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireRole } from "@/lib/auth/require-role";
import { createClient } from "@/lib/supabase/server";

const FAILED = "Could not delete the customer. Try again in a moment.";

/** Removes a customer added by mistake or for testing. The database refuses one with a project. */
export async function deleteCustomer(
  input: unknown,
): Promise<{ error: string | null }> {
  await requireRole("admin");
  const parsed = z.uuid().safeParse(input);
  if (!parsed.success) return { error: FAILED };

  const supabase = await createClient();
  const { error } = await supabase.rpc("delete_customer", {
    contact: parsed.data,
  });
  if (error) {
    console.error("Could not delete the customer", error);
    return {
      error:
        error.code === "23503"
          ? "This customer has a project or handover record, so they can't be deleted."
          : FAILED,
    };
  }

  revalidatePath("/customers");
  return { error: null };
}

/** Removes a company and its people. The database refuses one with a project. */
export async function deleteCompany(
  input: unknown,
): Promise<{ error: string | null }> {
  await requireRole("admin");
  const parsed = z.uuid().safeParse(input);
  const failed = "Could not delete the company. Try again in a moment.";
  if (!parsed.success) return { error: failed };

  const supabase = await createClient();
  const { error } = await supabase.rpc("delete_company", {
    company: parsed.data,
  });
  if (error) {
    console.error("Could not delete the company", error);
    return {
      error:
        error.code === "23503"
          ? "Someone at this company has a project or handover record, so it can't be deleted."
          : failed,
    };
  }

  revalidatePath("/customers");
  return { error: null };
}
