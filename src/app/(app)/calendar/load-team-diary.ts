import { z } from "zod";
import type { CalendarDate } from "@/lib/format/date";
import { createClient } from "@/lib/supabase/server";
import { ActivityStatus, ActivityType } from "../activities/schemas";
import type { CalendarActivity } from "./calendar-data";
import { mytWindow } from "./calendar-period";

const rows = z.array(
  z.object({
    id: z.string(),
    owner_id: z.string(),
    type: ActivityType,
    purpose: z.string(),
    starts_at: z.string(),
    status: ActivityStatus,
    contact_name: z.string(),
    company_name: z.string(),
  }),
);

/**
 * The appointments of a director's own team and the site team, whom their own row access
 * does not reach. No customer id: the customer pages stay closed to them.
 */
export async function loadTeamDiary(
  from: CalendarDate,
  to: CalendarDate,
): Promise<CalendarActivity[]> {
  const window = mytWindow(from, to);
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("team_diary", {
    p_from: window.start,
    p_to: window.end,
  });
  if (error) throw new Error(`Could not load the diary: ${error.message}`);
  return rows.parse(data).map(({ contact_name, company_name, ...row }) => ({
    ...row,
    contact_id: "",
    outcome: null,
    activity_invitees: [],
    contacts: { name: contact_name, companies: { name: company_name } },
  }));
}
