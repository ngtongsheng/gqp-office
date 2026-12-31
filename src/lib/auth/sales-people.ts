import { createClient } from "@/lib/supabase/server";
import { type TeamMember, teamRows, toTeamMembers } from "./team-directory";

/** Sales people still with the company, for the salesperson filters. Goes through sales_people(). */
export async function getSalesPeople(): Promise<TeamMember[]> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("sales_people");
  if (error) {
    throw new Error(`Could not load the sales people: ${error.message}`);
  }
  return toTeamMembers(teamRows.parse(data));
}
