import type { ScoredMatch, TeamStanding } from "./standings";
import type { TeamId } from "./types";

/**
 * "What it takes" lines for the live leaderboard, e.g. "Clinches with 2 more points"
 * or "Needs 5 of its last 6 to pass Nichols".
 *
 * Every Saturday/Sunday mini-match is worth 1 point (0.5 each when halved), so a
 * team's points still in play are its unfinished matches plus the matches it will
 * play on days whose matchups haven't been set yet. A match already decided
 * (leader can't be caught) counts as banked for the leader.
 *
 * Claims are conservative: "clinched" and "eliminated" are only shown when no
 * result of the remaining matches could change them, including the tie-breaker
 * (Sat/Sun match record). The clinch number is enough on its own, whoever the
 * points come from.
 */

export type ScenarioKind =
  | "champion"
  | "clinched"
  | "can_clinch"
  | "leading"
  | "tied_lead"
  | "chasing"
  | "long_shot"
  | "eliminated"
  | "waiting"
  | "tiebreak";

export interface TeamScenario {
  teamId: TeamId;
  kind: ScenarioKind;
  /** Points this team is guaranteed to finish with. */
  floor: number;
  /** Most points this team can still finish with. */
  ceiling: number;
  /** Points still to play for. */
  remaining: number;
  /** can_clinch: points that guarantee the title. chasing: points needed to pass `targetTeamId`'s guaranteed total. */
  needed: number | null;
  /** The team to catch (chasing, long_shot, eliminated). */
  targetTeamId: TeamId | null;
}

/** Mini-matches each team plays per day for a given roster size. */
export function matchesPerTeam(rosterSize: number): { saturday: number; sunday: number } {
  return {
    // Pairs play 3 six-hole matches.
    saturday: Math.floor(rosterSize / 2) * 3,
    // Each golfer plays the other 3 in their foursome.
    sunday: rosterSize * 3,
  };
}

/**
 * Matches each team still has to play that haven't been set up yet
 * (e.g. Sunday before the pairings are made), from roster sizes.
 */
export function unscheduledMatches(rosterSizes: Record<TeamId, number>, matches: ScoredMatch[]): Record<TeamId, number> {
  const out: Record<TeamId, number> = {};
  for (const [teamId, size] of Object.entries(rosterSizes)) {
    const expected = matchesPerTeam(size);
    const scheduled = { saturday: 0, sunday: 0 };
    for (const { day, match } of matches) {
      if (match.sideA.teamId === teamId || match.sideB.teamId === teamId) scheduled[day]++;
    }
    out[teamId] =
      Math.max(0, expected.saturday - scheduled.saturday) + Math.max(0, expected.sunday - scheduled.sunday);
  }
  return out;
}

interface Outlook {
  teamId: TeamId;
  floor: number;
  ceiling: number;
  open: number;
  /** Sat/Sun record points (W = 1, H = 0.5), worst and best case. */
  recordFloor: number;
  recordCeiling: number;
}

/** True when `a` finishes ahead of `b` however the remaining matches go. */
function surelyAhead(a: Outlook, b: Outlook): boolean {
  if (a.floor > b.ceiling) return true;
  // Equal points is only possible with `a` losing everything left and `b` winning everything left,
  // so the first tie-breaker (match record) is then known too.
  return a.floor === b.ceiling && a.recordFloor > b.recordCeiling;
}

/**
 * @param standings  from `computeStandings`, in order.
 * @param fridayFinal  scenarios are only shown once Friday's points are banked.
 * @param unscheduled  from `unscheduledMatches`.
 */
export function computeScenarios(
  standings: TeamStanding[],
  matches: ScoredMatch[],
  fridayFinal: boolean,
  unscheduled: Record<TeamId, number> = {},
): TeamScenario[] {
  if (!fridayFinal || standings.length < 2) return [];

  const outlooks = standings.map((s): Outlook => {
    let locked = 0;
    let open = unscheduled[s.teamId] ?? 0;
    for (const { match, result } of matches) {
      if (result.state === "final") continue;
      const side = match.sideA.teamId === s.teamId ? 1 : match.sideB.teamId === s.teamId ? -1 : 0;
      if (!side) continue;
      if (result.decided) {
        if (Math.sign(result.margin) === side) locked++;
      } else open++;
    }
    const record = s.matchRecord.wins + s.matchRecord.halves * 0.5 + locked;
    return {
      teamId: s.teamId,
      floor: s.total + locked,
      ceiling: s.total + locked + open,
      open,
      recordFloor: record,
      recordCeiling: record + open,
    };
  });

  const anyOpen = outlooks.some((o) => o.open > 0);
  const allFinal = !anyOpen && matches.every((m) => m.result.state === "final");
  const leader = outlooks[0];
  const leaderClinched = outlooks.slice(1).every((o) => surelyAhead(leader, o));

  return outlooks.map((o, i): TeamScenario => {
    const base = { teamId: o.teamId, floor: o.floor, ceiling: o.ceiling, remaining: o.open, needed: null, targetTeamId: null };
    const rivals = outlooks.filter((x) => x !== o);

    if (rivals.every((r) => surelyAhead(o, r))) return { ...base, kind: allFinal ? "champion" : "clinched" };

    const ahead = rivals.find((r) => surelyAhead(r, o));
    if (ahead) return { ...base, kind: "eliminated", targetTeamId: leaderClinched ? leader.teamId : ahead.teamId };

    if (o.open === 0) return { ...base, kind: anyOpen ? "waiting" : "tiebreak" };

    const isLeader = i === 0 && !standings[0].tied;
    if (isLeader) {
      // Enough points to pass every rival's best case, wherever they come from.
      const best = Math.max(...rivals.map((r) => r.ceiling));
      const needed = best - o.floor + 0.5;
      return needed <= o.open ? { ...base, kind: "can_clinch", needed } : { ...base, kind: "leading" };
    }
    if (standings[i].position === 1) return { ...base, kind: "tied_lead" };

    // Chasing: points to pass the leader's guaranteed total.
    const target = outlooks.find((x) => x.teamId === standings[0].teamId && x !== o) ?? leader;
    const needed = Math.max(0.5, target.floor - o.floor + 0.5);
    return needed <= o.open
      ? { ...base, kind: "chasing", needed, targetTeamId: target.teamId }
      : { ...base, kind: "long_shot", needed: o.open, targetTeamId: target.teamId };
  });
}

const pts = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(1));
const plural = (n: number) => (n === 1 ? "point" : "points");

/** One short line for the leaderboard. `name` turns a team id into a display name. */
export function describeScenario(s: TeamScenario, name: (teamId: TeamId) => string): string {
  const target = s.targetTeamId ? name(s.targetTeamId) : "the leader";
  switch (s.kind) {
    case "champion":
      return "Champions";
    case "clinched":
      return "Clinched the title";
    case "can_clinch":
      return `Clinches with ${pts(s.needed!)} more ${plural(s.needed!)} (${pts(s.remaining)} to play)`;
    case "leading":
      return `Leads with ${pts(s.remaining)} ${plural(s.remaining)} left to play`;
    case "tied_lead":
      return `Tied for the lead, ${pts(s.remaining)} ${plural(s.remaining)} left to play`;
    case "chasing":
      return s.needed === s.remaining
        ? `Needs all ${pts(s.remaining)} left to pass ${target}`
        : `Needs ${pts(s.needed!)} of the last ${pts(s.remaining)} to pass ${target}`;
    case "long_shot":
      return `Needs all ${pts(s.remaining)} left and the tie-breaker to catch ${target}`;
    case "eliminated":
      return "Eliminated";
    case "waiting":
      return "Done playing, waiting on the other matches";
    case "tiebreak":
      return "Level with the leader: holes won decides it";
  }
}
