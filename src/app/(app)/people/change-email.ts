import {
  ADMIN_UNAVAILABLE_MESSAGE,
  createAdminClient,
} from "@/lib/supabase/admin";

/**
 * Changes the email someone signs in with. Only possible before their first sign-in: after that their
 * Google account is tied to the old email, so a new one would lock them out.
 * Returns a plain message when it could not be changed, or null when it was (or already matched).
 */
export async function changePersonEmail(
  userId: string,
  email: string,
): Promise<string | null> {
  const admin = createAdminClient();
  if (!admin) return ADMIN_UNAVAILABLE_MESSAGE;

  const { data, error: readError } = await admin.auth.admin.getUserById(userId);
  if (readError || !data.user) {
    console.error("Could not read the person's sign-in", readError);
    return "Could not change the email. Try again in a moment.";
  }
  if (data.user.email === email) return null;
  if (data.user.last_sign_in_at) {
    return "They have already signed in, so their email can't be changed.";
  }

  const { error } = await admin.auth.admin.updateUserById(userId, {
    email,
    email_confirm: true,
  });
  if (error) {
    if (error.code === "email_exists") {
      return "Someone with that email is already added.";
    }
    console.error("Could not change the email", error);
    return "Could not change the email. Try again in a moment.";
  }
  return null;
}
