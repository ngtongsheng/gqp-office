import { z } from "zod";
import { createClient } from "@/lib/supabase/server";

const rows = z.array(z.object({ id: z.uuid(), job_role: z.string() }));

/** Who has a column in the team's week (sales and site) and who never does (the MD). */
export async function loadColumnIds() {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("calendar_people");
  if (error) throw new Error(`Could not load the team: ${error.message}`);
  const people = rows.parse(data);
  const ids = (isMd: boolean) =>
    new Set(
      people.filter((p) => (p.job_role === "md") === isMd).map((p) => p.id),
    );
  return { shownIds: ids(false), hiddenIds: ids(true) };
}
