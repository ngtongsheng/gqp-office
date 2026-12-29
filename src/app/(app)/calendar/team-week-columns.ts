import type { TeamMember } from "@/lib/auth/team-directory";

/**
 * The names across the top of the team's week: the sales and site people the viewer may see,
 * so an empty diary still shows, plus anyone else with something in this week. Never the MD.
 */
export function teamWeekColumns(input: {
  choices: readonly TeamMember[];
  shownIds: ReadonlySet<string>;
  hiddenIds: ReadonlySet<string>;
  ownerIds: ReadonlySet<string>;
}): TeamMember[] {
  return input.choices.filter(
    (member) =>
      !input.hiddenIds.has(member.id) &&
      (input.shownIds.has(member.id) || input.ownerIds.has(member.id)),
  );
}
