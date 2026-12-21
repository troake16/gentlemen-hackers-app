import type { Golfer, Group, GroupPlayer, MatchRow, Round, Team, TeamMember } from "@/lib/db";
import { buildSaturdayMatches, buildSundayMatches, type MiniMatch } from "@/lib/scoring";

const TEAM_SIZE = 4;

export interface FillInput {
  tripId: string;
  teams: Team[];
  members: TeamMember[];
  /** Golfers coming on the trip, used before anyone else. */
  freeAgentIds: string[];
  golfers: Pick<Golfer, "id" | "active" | "role">[];
  rounds: Round[];
  groups: Group[];
  players: GroupPlayer[];
}

export interface FillPlan {
  members: TeamMember[];
  players: GroupPlayer[];
  matches: Omit<MatchRow, "id">[];
}

/**
 * Fills the gaps in a practice trip so there's something to score: tops teams up to four
 * golfers, then puts players in each round's tee times and builds the matchups. Rounds that
 * already have players are left as they are. Needs a tee time per team in each round.
 */
export function planPracticeFill(d: FillInput): FillPlan {
  const taken = new Set(d.members.map((m) => m.golfer_id));
  const usable = d.golfers.filter((g) => g.active && g.role !== "spectator").map((g) => g.id);
  const coming = new Set(d.freeAgentIds);
  const pool = [...usable.filter((id) => coming.has(id)), ...usable.filter((id) => !coming.has(id))].filter((id) => !taken.has(id));

  const newMembers: TeamMember[] = [];
  const rosters = d.teams.map((t) => {
    const roster = d.members.filter((m) => m.team_id === t.id).map((m) => m.golfer_id);
    while (roster.length < TEAM_SIZE && pool.length) {
      const golfer_id = pool.shift()!;
      roster.push(golfer_id);
      newMembers.push({ team_id: t.id, golfer_id, trip_id: d.tripId });
    }
    return { teamId: t.id, golfers: roster.slice(0, TEAM_SIZE) };
  });

  const players: GroupPlayer[] = [];
  const matches: Omit<MatchRow, "id">[] = [];
  const addMatches = (groupId: string, list: MiniMatch[]) =>
    list.forEach((m) =>
      matches.push({
        round_id: m.roundId,
        group_id: groupId,
        segment: m.segment,
        format: m.format,
        team_a_id: m.sideA.teamId,
        team_b_id: m.sideB.teamId,
        side_a: m.sideA.golferIds,
        side_b: m.sideB.golferIds,
      }),
    );

  const n = rosters.length;
  if (n < 2 || rosters.some((r) => r.golfers.length < TEAM_SIZE)) return { members: newMembers, players, matches };

  for (const round of d.rounds) {
    const groups = d.groups.filter((g) => g.round_id === round.id).sort((a, b) => a.sort - b.sort);
    if (groups.length < n || d.players.some((p) => groups.some((g) => g.id === p.group_id))) continue;
    if (round.format === "singles_rotation" && n < 4) continue;

    for (let i = 0; i < n; i++) {
      const group_id = groups[i].id;
      if (round.format === "team_scramble") {
        const { teamId, golfers } = rosters[i];
        players.push(...golfers.map((golfer_id) => ({ group_id, golfer_id, team_id: teamId, side: null, seed: null })));
      } else if (round.format === "pairs_rotation") {
        // Each team's first pair plays the next team's second pair.
        const a = { teamId: rosters[i].teamId, golferIds: rosters[i].golfers.slice(0, 2) };
        const b = { teamId: rosters[(i + 1) % n].teamId, golferIds: rosters[(i + 1) % n].golfers.slice(2, 4) };
        for (const [side, s] of [["A", a], ["B", b]] as const) {
          players.push(...s.golferIds.map((golfer_id) => ({ group_id, golfer_id, team_id: s.teamId, side, seed: null })));
        }
        addMatches(group_id, buildSaturdayMatches(round.id, group_id, a, b));
      } else {
        // One golfer from each of four teams. With more teams, each group sits a different one out.
        const four = [0, 1, 2, 3].map((k) => ({ teamId: rosters[(i + k) % n].teamId, golferId: rosters[(i + k) % n].golfers[k] }));
        players.push(...four.map((s, k) => ({ group_id, golfer_id: s.golferId, team_id: s.teamId, side: null, seed: k + 1 })));
        addMatches(group_id, buildSundayMatches(round.id, group_id, four));
      }
    }
  }
  return { members: newMembers, players, matches };
}
