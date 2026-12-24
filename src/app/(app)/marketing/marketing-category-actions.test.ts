import { beforeEach, describe, expect, it, vi } from "vitest";
import { getCurrentProfile, type Profile } from "@/lib/auth/current-profile";
import { createClient } from "@/lib/supabase/server";
import { saveMarketingCategories } from "./marketing-category-actions";

vi.mock("@/lib/auth/current-profile", () => ({ getCurrentProfile: vi.fn() }));
vi.mock("@/lib/supabase/server", () => ({ createClient: vi.fn() }));
vi.mock("@/lib/auth/access-overrides", () => ({
  loadAccessOverrides: async () => ({}),
}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("next/navigation", () => ({
  redirect: vi.fn((path: string) => {
    throw new Error(`redirect:${path}`);
  }),
  notFound: vi.fn(() => {
    throw new Error("notFound");
  }),
}));

const A = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const B = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
const C = "cccccccc-cccc-4ccc-8ccc-cccccccccccc";

const profile = (jobRole: Profile["jobRole"]): Profile => ({
  id: "11111111-1111-4111-8111-111111111111",
  fullName: "Mei",
  role: "staff",
  jobRole,
  arrangesStock: false,
  sells: false,
  seesMargin: false,
  commissionMode: "standard",
  yearlyTarget: null,
  language: "en",
});

const rpc = vi.fn();

/** A database whose save function answers `error`. */
function givenDatabase(error: { code: string } | null = null) {
  rpc.mockResolvedValue({ error });
  vi.mocked(createClient).mockResolvedValue({ rpc } as unknown as Awaited<
    ReturnType<typeof createClient>
  >);
}

beforeEach(() => {
  vi.resetAllMocks();
  vi.spyOn(console, "error").mockImplementation(() => {});
  vi.mocked(getCurrentProfile).mockResolvedValue(profile("support"));
});

describe("saveMarketingCategories", () => {
  it("saves the whole list, in the order it comes, in one call", async () => {
    givenDatabase();
    expect(
      await saveMarketingCategories([
        { id: C, name: " New category " },
        { id: A, name: "Folder" },
      ]),
    ).toEqual({ error: null });
    expect(rpc.mock.calls).toEqual([
      [
        "save_marketing_categories",
        {
          categories: [
            { id: C, name: "New category" },
            { id: A, name: "Folder" },
          ],
        },
      ],
    ]);
  });

  it.each([
    ["23503", /still use/],
    ["23505", /same name/],
    ["42501", /not change it/],
    ["08006", /Try again/],
  ])("explains a save the database refuses with %s", async (code, message) => {
    givenDatabase({ code });
    expect(
      (await saveMarketingCategories([{ id: A, name: "Folder" }])).error,
    ).toMatch(message);
  });

  it("refuses an empty name and names that differ only in capitals", async () => {
    givenDatabase();
    expect((await saveMarketingCategories([{ id: A, name: "  " }])).error).toBe(
      "Give every category a name.",
    );
    expect(
      (
        await saveMarketingCategories([
          { id: A, name: "Folder" },
          { id: B, name: "FOLDER" },
        ])
      ).error,
    ).toBe("Two categories have the same name.");
    expect(rpc).not.toHaveBeenCalled();
  });

  it("refuses HR & Accounts", async () => {
    vi.mocked(getCurrentProfile).mockResolvedValue(profile("accounts"));
    givenDatabase();
    expect(
      (await saveMarketingCategories([{ id: A, name: "Folder" }])).error,
    ).toBe("You can look at this page but not change it.");
    expect(rpc).not.toHaveBeenCalled();
  });
});
