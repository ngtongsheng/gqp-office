import { beforeEach, describe, expect, it, vi } from "vitest";
import { createAdminClient } from "@/lib/supabase/admin";
import { changePersonEmail } from "./change-email";

vi.mock("@/lib/supabase/admin", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/supabase/admin")>()),
  createAdminClient: vi.fn(),
}));

const USER_ID = "22222222-2222-4222-8222-222222222222";

function fakeAdmin(
  user: { email: string; last_sign_in_at?: string } | null,
  updateError: { code: string } | null = null,
) {
  const getUserById = vi.fn(async () => ({ data: { user }, error: null }));
  const updateUserById = vi.fn(async () => ({ error: updateError }));
  vi.mocked(createAdminClient).mockReturnValue({
    auth: { admin: { getUserById, updateUserById } },
  } as unknown as ReturnType<typeof createAdminClient>);
  return { updateUserById };
}

describe("changePersonEmail", () => {
  beforeEach(() => vi.mocked(createAdminClient).mockReset());

  it("says so when the service key is missing", async () => {
    vi.mocked(createAdminClient).mockReturnValue(null);
    expect(await changePersonEmail(USER_ID, "new@example.com")).toBe(
      "Adding people works on the live app, or after Claude sets up your laptop.",
    );
  });

  it("changes the email of someone who never signed in", async () => {
    const { updateUserById } = fakeAdmin({ email: "old@example.com" });
    expect(await changePersonEmail(USER_ID, "new@example.com")).toBeNull();
    expect(updateUserById).toHaveBeenCalledWith(USER_ID, {
      email: "new@example.com",
      email_confirm: true,
    });
  });

  it("refuses once they have signed in", async () => {
    const { updateUserById } = fakeAdmin({
      email: "old@example.com",
      last_sign_in_at: "2026-12-01T00:00:00Z",
    });
    expect(await changePersonEmail(USER_ID, "new@example.com")).toBe(
      "They have already signed in, so their email can't be changed.",
    );
    expect(updateUserById).not.toHaveBeenCalled();
  });

  it("does nothing when the email is the same, even after sign-in", async () => {
    const { updateUserById } = fakeAdmin({
      email: "same@example.com",
      last_sign_in_at: "2026-12-01T00:00:00Z",
    });
    expect(await changePersonEmail(USER_ID, "same@example.com")).toBeNull();
    expect(updateUserById).not.toHaveBeenCalled();
  });

  it("says when someone else already has that email", async () => {
    fakeAdmin({ email: "old@example.com" }, { code: "email_exists" });
    expect(await changePersonEmail(USER_ID, "taken@example.com")).toBe(
      "Someone with that email is already added.",
    );
  });
});
