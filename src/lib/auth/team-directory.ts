import { cache } from "react";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";

export const teamRows = z.array(
  z.object({ id: z.uuid(), full_name: z.string().nullable() }),
);

export type TeamMember = { id: string; name: string };

export const toTeamMembers = (rows: z.infer<typeof teamRows>): TeamMember[] =>
  rows
    .map((row) => ({ id: row.id, name: row.full_name ?? "Unnamed" }))
    .sort((a, b) => a.name.localeCompare(b.name));

/** Everyone's id and name. Staff cannot read other profiles directly, so this goes through team_directory(). Cached per request. */
export const getTeamDirectory = cache(async (): Promise<TeamMember[]> => {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("team_directory");
  if (error) throw new Error(`Could not load the team: ${error.message}`);
  return toTeamMembers(teamRows.parse(data));
});
