import {
  FORMAT_SCORING,
  SEGMENT_HOLES,
  type GolferId,
  type HoleScore,
  type MiniMatch,
  type MiniMatchResult,
  type Scorecard,
  type Side,
  type SideCards,
} from "./types";

export const emptyCard = (): Scorecard => Array.from({ length: 18 }, () => null);

/**
 * Where the raw entries live:
 * - `golfer` cards: per-golfer gross scores (four-ball, singles).
 * - `team` cards: one ball per side (scramble / alt shot), keyed by `sideKey(side)`.
 */
export interface ScoreBook {
  golfer: Record<GolferId, Scorecard>;
  team: Record<string, Scorecard>;
}

/** Stable key for a side's shared ball, e.g. "teamA:g1+g2". */
export function sideKey(side: Side): string {
  return `${side.teamId}:${[...side.golferIds].sort().join("+")}`;
}

function bestBall(scores: HoleScore[]): HoleScore {
  const entered = scores.filter((s): s is number => s !== null);
  // Best ball only counts once every partner has a number in (or picked up).
  if (entered.length < scores.length) return null;
  return Math.min(...entered);
}

export function resolveSideCard(match: MiniMatch, side: Side, book: ScoreBook): Scorecard {
  const scoring = FORMAT_SCORING[match.format];
  if (scoring === "team") return book.team[sideKey(side)] ?? emptyCard();
  if (scoring === "individual") return book.golfer[side.golferIds[0]] ?? emptyCard();
  const cards = side.golferIds.map((g) => book.golfer[g] ?? emptyCard());
  return emptyCard().map((_, i) => bestBall(cards.map((c) => c[i])));
}

export function resolveSideCards(match: MiniMatch, book: ScoreBook): SideCards {
  return { a: resolveSideCard(match, match.sideA, book), b: resolveSideCard(match, match.sideB, book) };
}

/**
 * Score a 6-hole match play mini-match. All 6 holes are always played
 * (holes won count toward the final tie-breaker), but we flag when it is decided.
 */
export function scoreMiniMatch(match: MiniMatch, cards: SideCards): MiniMatchResult {
  const holes = SEGMENT_HOLES[match.segment];
  let wonA = 0;
  let wonB = 0;
  let halved = 0;
  let played = 0;
  let decidedAt: number | null = null;
  let leadAtClinch = 0;
  const holeWinners: MiniMatchResult["holes"] = holes.map(() => null);

  for (const hole of holes) {
    const a = cards.a[hole - 1];
    const b = cards.b[hole - 1];
    // Holes must be played in order; stop counting at the first gap.
    if (a === null || b === null) break;
    if (a < b) wonA++;
    else if (b < a) wonB++;
    else halved++;
    holeWinners[played] = a < b ? "A" : b < a ? "B" : "H";
    played++;
    if (decidedAt === null && Math.abs(wonA - wonB) > holes.length - played) {
      decidedAt = played;
      leadAtClinch = Math.abs(wonA - wonB);
    }
  }

  const margin = wonA - wonB;
  const remaining = holes.length - played;
  const state = played === 0 ? "not_started" : remaining === 0 ? "final" : "in_progress";
  const final = state === "final";
  const pointsA = !final ? 0 : margin > 0 ? 1 : margin < 0 ? 0 : 0.5;
  const pointsB = !final ? 0 : 1 - pointsA;

  return {
    matchId: match.id,
    segment: match.segment,
    state,
    holesPlayed: played,
    holesWonA: wonA,
    holesWonB: wonB,
    holesHalved: halved,
    margin,
    decided: decidedAt !== null,
    pointsA,
    pointsB,
    holes: holeWinners,
    ...describe(state, margin, played, remaining, decidedAt, leadAtClinch, holes.length),
  };
}

/**
 * Status in the words golfers use. A match decided early reads "Won 3&2" (3 up with 2 to
 * play when it was clinched); since all 6 holes are still played, the finishing margin
 * goes in the small note ("finished 4 UP").
 */
function describe(
  state: MiniMatchResult["state"],
  margin: number,
  played: number,
  remaining: number,
  decidedAt: number | null,
  leadAtClinch: number,
  length: number,
): Pick<MiniMatchResult, "status" | "statusNote"> {
  if (state === "not_started") return { status: "Not started" };
  const lead = Math.abs(margin);
  const early = decidedAt !== null && decidedAt < length;
  const shorthand = early ? `Won ${leadAtClinch}&${length - decidedAt}` : null;
  if (state === "final") {
    if (margin === 0) return { status: "Halved" };
    if (shorthand) return { status: shorthand, statusNote: lead === leadAtClinch ? undefined : `finished ${lead} UP` };
    return { status: `Won ${lead} UP` };
  }
  if (shorthand) return { status: shorthand, statusNote: `${lead} UP thru ${played}, playing it out` };
  if (margin === 0) return { status: `All Square thru ${played}` };
  if (lead === remaining) return { status: `${lead} UP thru ${played} (dormie)` };
  return { status: `${lead} UP thru ${played}` };
}
