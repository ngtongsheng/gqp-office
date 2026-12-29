import type { TeamMember } from "@/lib/auth/team-directory";

export const TEAM_GROUPS = [
  { value: "sales", label: "Sales team" },
  { value: "site", label: "Site team" },
] as const;

export type TeamGroup = (typeof TEAM_GROUPS)[number]["value"];

export type TeamFilter = {
  /** People the "Who" filter offers. */
  choices: TeamMember[];
  /** What is chosen, a group or a person; undefined for everyone. */
  picked: string | undefined;
  /** The one person to show, if a name is chosen. */
  who: string | undefined;
  /** The people in the chosen team, if a team is chosen. */
  only: ReadonlySet<string> | undefined;
};

/** The "Who" filter. A choice it does not offer, e.g. from a hand-edited link, is ignored. */
export function teamFilter(input: {
  members: readonly TeamMember[];
  picked: string | undefined;
  groups: Readonly<Record<TeamGroup, ReadonlySet<string>>>;
}): TeamFilter {
  const { members, picked, groups } = input;
  const group = TEAM_GROUPS.find(({ value }) => value === picked)?.value;
  const who = members.some((m) => m.id === picked) ? picked : undefined;
  return {
    choices: [...members],
    picked: group ?? who,
    who,
    only: group && groups[group],
  };
}
