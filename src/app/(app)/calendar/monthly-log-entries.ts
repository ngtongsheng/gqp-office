import { activityDay } from "../activities/last-activity";
import type { CalendarActivity } from "./calendar-data";

export type LogEntry = {
  id: string;
  /** dd/mm/yy. */
  date: string;
  company: string;
  customer: string;
  contactId: string;
  purpose: string;
};

const shortDate = (startsAt: string) => {
  const [year, month, day] = activityDay(startsAt).split("-");
  return `${day}/${month}/${year.slice(2)}`;
};

/**
 * One person's log, newest first: what they own and what they accepted to join. Cancelled
 * appointments and invitations not yet accepted are left out.
 */
export function monthlyLogEntries(
  activities: readonly CalendarActivity[],
  personId: string,
): LogEntry[] {
  return activities
    .filter(
      (a) =>
        a.status !== "cancelled" &&
        (a.owner_id === personId ||
          a.activity_invitees.some(
            (i) => i.profile_id === personId && i.status === "accepted",
          )),
    )
    .sort((a, b) => Date.parse(b.starts_at) - Date.parse(a.starts_at))
    .map((a) => ({
      id: a.id,
      date: shortDate(a.starts_at),
      company: a.contacts.companies.name,
      customer: a.contacts.name,
      contactId: a.contact_id,
      purpose: a.purpose,
    }));
}
