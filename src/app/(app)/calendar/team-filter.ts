import type { TeamMember } from "@/lib/auth/team-directory";

export type TeamFilter = {
  /** People the "Who" filter offers. */
  choices: TeamMember[];
  /** The person to show, or undefined for everyone. */
  who: string | undefined;
};

/** The "Who" filter. A person it does not offer, e.g. from a hand-edited link, is ignored. */
export function teamFilter(input: {
  members: readonly TeamMember[];
  picked: string | undefined;
}): TeamFilter {
  const { members, picked } = input;
  return {
    choices: [...members],
    who: members.some((m) => m.id === picked) ? picked : undefined,
  };
}
