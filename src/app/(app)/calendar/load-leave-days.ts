import { z } from "zod";
import type { CalendarDate } from "@/lib/format/date";
import { createClient } from "@/lib/supabase/server";

const rows = z.array(
  z.object({
    person_id: z.uuid(),
    day: z.string(),
    half_day: z.enum(["am", "pm"]).nullable(),
  }),
);

/** Who is away: what to show, by person and then by day. Never the leave type or reason. */
export type LeaveDays = ReadonlyMap<string, ReadonlyMap<CalendarDate, string>>;

export async function loadLeaveDays(
  from: CalendarDate,
  to: CalendarDate,
): Promise<LeaveDays> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("calendar_leave", {
    p_from: from,
    p_to: to,
  });
  if (error) throw new Error(`Could not load the leave: ${error.message}`);
  const people = new Map<string, Map<CalendarDate, string>>();
  for (const { person_id, day, half_day } of rows.parse(data)) {
    const days = people.get(person_id) ?? new Map<CalendarDate, string>();
    days.set(day, half_day ? `On leave (${half_day})` : "On leave");
    people.set(person_id, days);
  }
  return people;
}
