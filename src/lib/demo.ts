/**
 * DEMO DATA ONLY. Lets the leaderboard render before Supabase is connected.
 * Delete once real rounds exist.
 */
import {
  buildSaturdayMatches,
  emptyCard,
  resolveSideCards,
  scoreMiniMatch,
  scoreScramble,
  sideKey,
  type ScoreBook,
  type Scorecard,
  type ScoredMatch,
} from "@/lib/scoring";

export const DEMO_TEAMS = [
  { id: "t1", name: "Shankapotamus", color: "#b3202a" },
  { id: "t2", name: "Grip It & Sip It", color: "#1b2a5c" },
  { id: "t3", name: "Fore Skins", color: "#2f7d4a" },
  { id: "t4", name: "Bogey Men", color: "#c9a14a" },
];

const PAR = [4, 4, 3, 5, 4, 4, 3, 4, 5, 4, 4, 3, 5, 4, 4, 3, 4, 5];
const offset = (deltas: number[]): Scorecard => PAR.map((p, i) => p + (deltas[i] ?? 0));
const partial = (scores: number[]): Scorecard => {
  const c = emptyCard();
  scores.forEach((s, i) => (c[i] = s));
  return c;
};

export function demoBoard() {
  const friday = scoreScramble(
    [
      { teamId: "t1", card: offset([-1, 0, 0, -1, 0, -1, 0, 0, -1, 0, -1, 0, 0, -1, 0, 0, -1, 0]) },
      { teamId: "t2", card: offset([0, -1, 0, -1, 0, 0, 0, -1, -1, 0, 0, 0, -1, 0, 0, 0, -1, 0]) },
      { teamId: "t3", card: offset([0, -1, 0, -1, 0, 0, 0, -1, -1, 0, 0, 0, -1, 0, 0, 0, -1, 0]) },
      { teamId: "t4", card: offset([0, 0, 0, -1, 0, 0, 0, 0, -1, 0, 0, 1, -1, 0, 0, 0, 0, 0]) },
    ],
    PAR,
  );

  const g1A = { teamId: "t1", golferIds: ["p1", "p2"] };
  const g1B = { teamId: "t4", golferIds: ["p13", "p14"] };
  const g2A = { teamId: "t2", golferIds: ["p5", "p6"] };
  const g2B = { teamId: "t3", golferIds: ["p9", "p10"] };
  const book: ScoreBook = {
    team: {
      [sideKey(g1A)]: partial([4, 3, 3, 5, 4, 4]),
      [sideKey(g1B)]: partial([4, 4, 3, 4, 5, 4]),
      [sideKey(g2A)]: partial([3, 4, 3, 5, 4, 4]),
      [sideKey(g2B)]: partial([4, 4, 3, 5, 4, 4]),
    },
    golfer: {
      p1: partial([...Array(6).fill(4), 3, 5]),
      p2: partial([...Array(6).fill(4), 4, 4]),
      p13: partial([...Array(6).fill(4), 3, 4]),
      p14: partial([...Array(6).fill(4), 4, 5]),
      p5: partial([...Array(6).fill(4), 4]),
      p6: partial([...Array(6).fill(4), 3]),
      p9: partial([...Array(6).fill(4), 4]),
      p10: partial([...Array(6).fill(4), 4]),
    },
  };

  const matches: ScoredMatch[] = [
    ...buildSaturdayMatches("sat", "g1", g1A, g1B),
    ...buildSaturdayMatches("sat", "g2", g2A, g2B),
  ].map((match) => ({ day: "saturday", match, result: scoreMiniMatch(match, resolveSideCards(match, book)) }));

  return { friday, matches };
}
