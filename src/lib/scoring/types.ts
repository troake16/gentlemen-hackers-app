/**
 * Core scoring types. Everything is GROSS: the club does not use handicaps.
 *
 * A hole score of `null` means "not entered yet".
 */

export type HoleScore = number | null;

/** 18 gross scores, index 0 = hole 1. */
export type Scorecard = HoleScore[];

export type TeamId = string;
export type GolferId = string;

/** Holes 1-6, 7-12, 13-18. */
export type Segment = 1 | 2 | 3;

export const SEGMENT_HOLES: Record<Segment, readonly number[]> = {
  1: [1, 2, 3, 4, 5, 6],
  2: [7, 8, 9, 10, 11, 12],
  3: [13, 14, 15, 16, 17, 18],
};

/**
 * How a side's score on a hole is produced.
 * - `team`: one score for the side (scramble, alternate shot, four-ball: the pair enters its better ball).
 * - `best_ball`: lowest gross among the side's players (not used by default; kept for flexibility).
 * - `individual`: a single golfer (singles).
 */
export type SideScoring = "team" | "best_ball" | "individual";

export type MatchFormat =
  | "two_man_scramble"
  | "four_ball"
  | "modified_alt_shot"
  | "singles";

export const FORMAT_SCORING: Record<MatchFormat, SideScoring> = {
  two_man_scramble: "team",
  four_ball: "team",
  modified_alt_shot: "team",
  singles: "individual",
};

export const FORMAT_LABEL: Record<MatchFormat, string> = {
  two_man_scramble: "2-Man Scramble",
  four_ball: "Four-Ball",
  modified_alt_shot: "Modified Alternate Shot",
  singles: "Singles",
};

/** Saturday's rotation of formats by segment. */
export const SATURDAY_FORMATS: Record<Segment, MatchFormat> = {
  1: "two_man_scramble",
  2: "four_ball",
  3: "modified_alt_shot",
};

export interface Side {
  teamId: TeamId;
  golferIds: GolferId[];
}

/** One 6-hole match play mini-match worth 1 point. */
export interface MiniMatch {
  id: string;
  roundId: string;
  segment: Segment;
  format: MatchFormat;
  sideA: Side;
  sideB: Side;
}

/**
 * Scores for one match, already resolved to one number per side per hole
 * (see `resolveSideScores`). Arrays are 18 long, indexed by hole - 1.
 */
export interface SideCards {
  a: Scorecard;
  b: Scorecard;
}

export type MatchState = "not_started" | "in_progress" | "final";

export interface MiniMatchResult {
  matchId: string;
  segment: Segment;
  state: MatchState;
  holesPlayed: number;
  holesWonA: number;
  holesWonB: number;
  holesHalved: number;
  /** Positive = side A leads. */
  margin: number;
  /** True once the leader can no longer be caught, even though all 6 are played. */
  decided: boolean;
  /** Points only populated when final. 1 / 0 / 0.5. */
  pointsA: number;
  pointsB: number;
  /** Winner of each of the 6 holes in order: side "A", side "B", "H" halved, null not played. */
  holes: ("A" | "B" | "H" | null)[];
  /** e.g. "2 UP thru 4", "All Square thru 3", "Won 3&2", "Won 1 UP", "Halved". */
  status: string;
  /** Small print under an early finish: "finished 4 UP", or "3 UP thru 5, playing it out". */
  statusNote?: string;
}
