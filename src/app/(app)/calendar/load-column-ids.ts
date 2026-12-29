import { z } from "zod";
import { createClient } from "@/lib/supabase/server";

const rows = z.array(z.object({ id: z.uuid(), job_role: z.string() }));

const SALES_ROLES = ["director", "bd", "sales"];

/**
 * Who has a column in the team's week (sales and site), who never does (the MD),
 * and who belongs to each team the filter offers.
 */
export async function loadColumnIds() {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("calendar_people");
  if (error) throw new Error(`Could not load the team: ${error.message}`);
  const people = rows.parse(data);
  const ids = (has: (role: string) => boolean) =>
    new Set(people.filter((p) => has(p.job_role)).map((p) => p.id));
  return {
    shownIds: ids((role) => role !== "md"),
    hiddenIds: ids((role) => role === "md"),
    groups: {
      sales: ids((role) => SALES_ROLES.includes(role)),
      site: ids((role) => role === "site"),
    },
  };
}
