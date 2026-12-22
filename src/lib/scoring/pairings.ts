import { SATURDAY_FORMATS, type GolferId, type MiniMatch, type Segment, type Side, type TeamId } from "./types";

/**
 * Saturday: a foursome is two pairs from different teams. The same pairs play
 * all 18 holes, changing format every 6 holes: 3 mini-matches, 1 point each.
 */
export function buildSaturdayMatches(roundId: string, groupId: string, pairA: Side, pairB: Side): MiniMatch[] {
  return ([1, 2, 3] as Segment[]).map((segment) => ({
    id: `${groupId}-s${segment}`,
    roundId,
    segment,
    format: SATURDAY_FORMATS[segment],
    sideA: pairA,
    sideB: pairB,
  }));
}

export interface SeededGolfer {
  golferId: GolferId;
  teamId: TeamId;
}

/**
 * Sunday: each foursome has four golfers ordered by their team's standing
 * (seed 1 = golfer from the leading team). Each golfer plays the other three,
 * one 6-hole singles match per segment:
 *   Holes 1-6:   1 v 4, 2 v 3
 *   Holes 7-12:  1 v 3, 2 v 4
 *   Holes 13-18: 1 v 2, 3 v 4
 * The admin can still override any matchup after it is generated.
 */
export const SUNDAY_ROTATION: Record<Segment, [number, number][]> = {
  1: [[1, 4], [2, 3]],
  2: [[1, 3], [2, 4]],
  3: [[1, 2], [3, 4]],
};

export function buildSundayMatches(roundId: string, groupId: string, seeded: SeededGolfer[]): MiniMatch[] {
  if (seeded.length !== 4) {
    throw new Error(`Sunday rotation needs exactly 4 golfers in a group, got ${seeded.length}`);
  }
  const matches: MiniMatch[] = [];
  for (const segment of [1, 2, 3] as Segment[]) {
    SUNDAY_ROTATION[segment].forEach(([x, y], idx) => {
      const a = seeded[x - 1];
      const b = seeded[y - 1];
      matches.push({
        id: `${groupId}-s${segment}-m${idx + 1}`,
        roundId,
        segment,
        format: "singles",
        sideA: { teamId: a.teamId, golferIds: [a.golferId] },
        sideB: { teamId: b.teamId, golferIds: [b.golferId] },
      });
    });
  }
  return matches;
}

/** Which six-hole match a hole belongs to: 1-6, 7-12 or 13-18. */
export const segmentOf = (hole: number) => Math.ceil(hole / 6) as Segment;
