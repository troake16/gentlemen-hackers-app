import type { Group, GroupPlayer, HoleScoreRow, MatchRow, Round, Team, TeamMember } from "@/lib/db";

export interface Data {
  rounds: Round[];
  groups: Group[];
  players: GroupPlayer[];
  matches: MatchRow[];
  teams: Team[];
  members: TeamMember[];
  /** Friday and Saturday scores, for seeding Sunday by the standings. */
  scores: HoleScoreRow[];
}
