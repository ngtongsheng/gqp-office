"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireRole } from "@/lib/auth/require-role";
import {
  ADMIN_UNAVAILABLE_MESSAGE,
  createAdminClient,
} from "@/lib/supabase/admin";

const FAILED = "Could not delete them. Try again in a moment.";
const HAS_RECORDS =
  "They have records under their name, so they can't be deleted. Tick Has left instead.";

/**
 * Removes someone added by mistake. Only before their first sign-in, and only when nothing is under
 * their name: the database refuses to remove a person any record still points to.
 */
export async function deletePerson(
  input: unknown,
): Promise<{ error: string | null }> {
  const me = await requireRole("admin");
  const parsed = z.uuid().safeParse(input);
  if (!parsed.success || parsed.data === me.id) return { error: FAILED };
  const userId = parsed.data;

  const admin = createAdminClient();
  if (!admin) return { error: ADMIN_UNAVAILABLE_MESSAGE };

  const { data, error: readError } = await admin.auth.admin.getUserById(userId);
  if (readError || !data.user) {
    console.error("Could not read the person's sign-in", readError);
    return { error: FAILED };
  }
  if (data.user.last_sign_in_at) {
    return {
      error: "They have already signed in. Tick Has left instead.",
    };
  }

  // The database would only blank "Reports to" for these people, so check them here.
  const { count, error: teamError } = await admin
    .from("profiles")
    .select("id", { count: "exact", head: true })
    .eq("reports_to", userId);
  if (teamError) {
    console.error("Could not check who reports to the person", teamError);
    return { error: FAILED };
  }
  if (count) {
    return {
      error: "Other people report to them. Change their Reports to first.",
    };
  }

  const { error } = await admin.auth.admin.deleteUser(userId);
  if (error) {
    console.error("Could not delete the person", error);
    // A record still pointing at them surfaces as a server error from the sign-in service.
    return { error: error.status === 500 ? HAS_RECORDS : FAILED };
  }

  revalidatePath("/people");
  return { error: null };
}
