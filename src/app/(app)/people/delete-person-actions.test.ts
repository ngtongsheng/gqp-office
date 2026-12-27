import { beforeEach, describe, expect, it, vi } from "vitest";
import { getCurrentProfile, type Profile } from "@/lib/auth/current-profile";
import { createAdminClient } from "@/lib/supabase/admin";
import { deletePerson } from "./delete-person-actions";

vi.mock("@/lib/auth/current-profile", () => ({ getCurrentProfile: vi.fn() }));
vi.mock("@/lib/supabase/admin", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/supabase/admin")>()),
  createAdminClient: vi.fn(),
}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("next/navigation", () => ({
  redirect: vi.fn((path: string) => {
    throw new Error(`redirect:${path}`);
  }),
}));

const ME = "11111111-1111-4111-8111-111111111111";
const OTHER = "22222222-2222-4222-8222-222222222222";

const signedInAs = (role: Profile["role"]) =>
  vi
    .mocked(getCurrentProfile)
    .mockResolvedValue({ id: ME, role } as unknown as Profile);

function fakeAdmin({
  lastSignIn,
  reports = 0,
  deleteError = null,
}: {
  lastSignIn?: string;
  reports?: number;
  deleteError?: { status: number } | null;
} = {}) {
  const deleteUser = vi.fn(async () => ({ error: deleteError }));
  vi.mocked(createAdminClient).mockReturnValue({
    auth: {
      admin: {
        getUserById: vi.fn(async () => ({
          data: { user: { last_sign_in_at: lastSignIn } },
          error: null,
        })),
        deleteUser,
      },
    },
    from: () => ({
      select: () => ({ eq: async () => ({ count: reports, error: null }) }),
    }),
  } as unknown as ReturnType<typeof createAdminClient>);
  return { deleteUser };
}

describe("deletePerson", () => {
  beforeEach(() => {
    vi.mocked(createAdminClient).mockReset();
    signedInAs("admin");
  });

  it("rejects staff", async () => {
    signedInAs("staff");
    await expect(deletePerson(OTHER)).rejects.toThrow("redirect:/");
    expect(createAdminClient).not.toHaveBeenCalled();
  });

  it("never deletes yourself", async () => {
    const { deleteUser } = fakeAdmin();
    expect((await deletePerson(ME)).error).not.toBeNull();
    expect(deleteUser).not.toHaveBeenCalled();
  });

  it("deletes someone who never signed in", async () => {
    const { deleteUser } = fakeAdmin();
    expect(await deletePerson(OTHER)).toEqual({ error: null });
    expect(deleteUser).toHaveBeenCalledWith(OTHER);
  });

  it("keeps someone who has signed in", async () => {
    const { deleteUser } = fakeAdmin({ lastSignIn: "2026-12-01T00:00:00Z" });
    expect((await deletePerson(OTHER)).error).toContain("already signed in");
    expect(deleteUser).not.toHaveBeenCalled();
  });

  it("keeps someone others report to", async () => {
    const { deleteUser } = fakeAdmin({ reports: 2 });
    expect((await deletePerson(OTHER)).error).toContain("report to them");
    expect(deleteUser).not.toHaveBeenCalled();
  });

  it("says when records are under their name", async () => {
    fakeAdmin({ deleteError: { status: 500 } });
    expect((await deletePerson(OTHER)).error).toContain("records");
  });
});
