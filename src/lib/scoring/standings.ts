import type { ScrambleResult } from "./scramble";
import type { GolferId, MiniMatch, MiniMatchResult, TeamId } from "./types";

export type Day = "friday" | "saturday" | "sunday";

export interface ScoredMatch {
  day: Exclude<Day, "friday">;
  match: MiniMatch;
  result: MiniMatchResult;
}

export interface Record3 {
  wins: number;
  losses: number;
  halves: number;
}

export interface TeamStanding {
  teamId: TeamId;
  points: Record<Day, number>;
  total: number;
  /** Total if every in-progress match ended right now (leader 1, all square 0.5). */
  projectedTotal: number;
  /** Saturday + Sunday mini-match record. First tie-breaker. */
  matchRecord: Record3;
  /** Holes won in Saturday + Sunday mini-matches. Second tie-breaker. */
  holesWon: number;
  position: number;
  tied: boolean;
}

export interface GolferStanding {
  golferId: GolferId;
  teamId: TeamId;
  record: Record3;
  points: number;
  holesWon: number;
}

const blankRecord = (): Record3 => ({ wins: 0, losses: 0, halves: 0 });
const recordPoints = (r: Record3) => r.wins + r.halves * 0.5;

function projected(result: MiniMatchResult): [number, number] {
  if (result.state === "final") return [result.pointsA, result.pointsB];
  if (result.state === "not_started") return [0, 0];
  if (result.margin > 0) return [1, 0];
  if (result.margin < 0) return [0, 1];
  return [0.5, 0.5];
}

/**
 * Weekend team standings.
 * Order: total points, then Sat/Sun match play record (W = 1, H = 0.5),
 * then holes won in Sat/Sun mini-matches. Anything still level is a shared position.
 */
export function computeStandings(
  teamIds: TeamId[],
  friday: ScrambleResult | null,
  matches: ScoredMatch[],
): TeamStanding[] {
  const rows = new Map<TeamId, Omit<TeamStanding, "position" | "tied">>();
  for (const teamId of teamIds) {
    rows.set(teamId, {
      teamId,
      points: { friday: 0, saturday: 0, sunday: 0 },
      total: 0,
      projectedTotal: 0,
      matchRecord: blankRecord(),
      holesWon: 0,
    });
  }

  for (const s of friday?.standings ?? []) {
    const row = rows.get(s.teamId);
    if (!row) continue;
    // Friday points are only banked once the whole field is in; until then they are projected.
    if (friday?.final) row.points.friday = s.points;
    row.projectedTotal += s.points;
  }

  for (const { day, match, result } of matches) {
    const a = rows.get(match.sideA.teamId);
    const b = rows.get(match.sideB.teamId);
    if (!a || !b) continue;
    const [pa, pb] = projected(result);
    a.projectedTotal += pa;
    b.projectedTotal += pb;
    a.holesWon += result.holesWonA;
    b.holesWon += result.holesWonB;
    if (result.state !== "final") continue;
    a.points[day] += result.pointsA;
    b.points[day] += result.pointsB;
    if (result.pointsA === 1) {
      a.matchRecord.wins++;
      b.matchRecord.losses++;
    } else if (result.pointsB === 1) {
      b.matchRecord.wins++;
      a.matchRecord.losses++;
    } else {
      a.matchRecord.halves++;
      b.matchRecord.halves++;
    }
  }

  const list = [...rows.values()].map((r) => ({
    ...r,
    total: r.points.friday + r.points.saturday + r.points.sunday,
  }));

  const cmp = (x: (typeof list)[number], y: (typeof list)[number]) =>
    y.total - x.total ||
    recordPoints(y.matchRecord) - recordPoints(x.matchRecord) ||
    y.holesWon - x.holesWon;

  list.sort(cmp);
  return list.map((row, i) => {
    const first = list.findIndex((other) => cmp(other, row) === 0);
    const tied = list.some((other, j) => j !== i && cmp(other, row) === 0);
    return { ...row, position: first + 1, tied };
  });
}

/** Individual Sat/Sun records, used for MVP and the trophy room. */
export function computeGolferStandings(matches: ScoredMatch[]): GolferStanding[] {
  const rows = new Map<GolferId, GolferStanding>();
  const get = (golferId: GolferId, teamId: TeamId) => {
    let row = rows.get(golferId);
    if (!row) {
      row = { golferId, teamId, record: blankRecord(), points: 0, holesWon: 0 };
      rows.set(golferId, row);
    }
    return row;
  };

  for (const { match, result } of matches) {
    const sides = [
      { side: match.sideA, pts: result.pointsA, won: result.holesWonA },
      { side: match.sideB, pts: result.pointsB, won: result.holesWonB },
    ];
    for (const { side, pts, won } of sides) {
      for (const g of side.golferIds) {
        const row = get(g, side.teamId);
        row.holesWon += won;
        if (result.state !== "final") continue;
        row.points += pts;
        if (pts === 1) row.record.wins++;
        else if (pts === 0) row.record.losses++;
        else row.record.halves++;
      }
    }
  }

  return [...rows.values()].sort((x, y) => y.points - x.points || y.holesWon - x.holesWon);
}
