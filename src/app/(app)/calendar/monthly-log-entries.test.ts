import { describe, expect, it } from "vitest";
import type { CalendarActivity } from "./calendar-data";
import { monthlyLogEntries } from "./monthly-log-entries";

const activity = (overrides: Partial<CalendarActivity>): CalendarActivity => ({
  id: "a1",
  contact_id: "c1",
  owner_id: "me",
  type: "visit",
  purpose: "Presentation",
  outcome: null,
  starts_at: "2026-12-24T02:00:00Z",
  status: "planned",
  activity_invitees: [],
  contacts: { name: "Hana", companies: { name: "Kiara" } },
  ...overrides,
});

describe("monthlyLogEntries", () => {
  it("lists own appointments newest first with a short date", () => {
    const entries = monthlyLogEntries(
      [
        activity({ id: "old", starts_at: "2026-12-03T02:00:00Z" }),
        activity({ id: "new" }),
      ],
      "me",
    );

    expect(entries.map((e) => e.id)).toEqual(["new", "old"]);
    expect(entries[0]).toMatchObject({
      date: "24/12/26",
      company: "Kiara",
      customer: "Hana",
      purpose: "Presentation",
    });
  });

  it("dates an entry by the Malaysian day", () => {
    const [entry] = monthlyLogEntries(
      [activity({ starts_at: "2026-12-23T17:00:00Z" })],
      "me",
    );

    expect(entry?.date).toBe("24/12/26");
  });

  it("includes accepted invitations and leaves out the rest", () => {
    const invited = (id: string, status: "accepted" | "pending") =>
      activity({
        id,
        owner_id: "other",
        activity_invitees: [{ profile_id: "me", status }],
      });
    const entries = monthlyLogEntries(
      [
        invited("yes", "accepted"),
        invited("waiting", "pending"),
        activity({ id: "off", status: "cancelled" }),
        activity({ id: "theirs", owner_id: "other" }),
      ],
      "me",
    );

    expect(entries.map((e) => e.id)).toEqual(["yes"]);
  });
});
