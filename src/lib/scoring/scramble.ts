import type { Scorecard, TeamId } from "./types";

export interface ScrambleEntry {
  teamId: TeamId;
  card: Scorecard;
}

export interface ScrambleStanding {
  teamId: TeamId;
  holesPlayed: number;
  strokes: number;
  /** Strokes relative to par on the holes played. */
  toPar: number;
  position: number;
  /** True when this position is shared with another team. */
  tied: boolean;
  /** Points awarded (provisional until every team is through 18). */
  points: number;
}

export interface ScrambleResult {
  final: boolean;
  standings: ScrambleStanding[];
}

/**
 * Points for finishing places: with 4 teams that's 4-3-2-1, with 5 teams 5-4-3-2-1.
 * Tied teams split the points for the places they occupy evenly,
 * e.g. two teams tied for 1st with 4 teams each get (4 + 3) / 2 = 3.5.
 */
export function placePoints(teamCount: number): number[] {
  return Array.from({ length: teamCount }, (_, i) => teamCount - i);
}

/**
 * Friday 4-man scramble, gross. Teams are ranked by score to par on the holes
 * they have played so the live board makes sense mid-round.
 */
export function scoreScramble(entries: ScrambleEntry[], par: number[]): ScrambleResult {
  const rows = entries.map((e) => {
    let strokes = 0;
    let parPlayed = 0;
    let holesPlayed = 0;
    e.card.forEach((s, i) => {
      if (s === null) return;
      strokes += s;
      parPlayed += par[i];
      holesPlayed++;
    });
    return { teamId: e.teamId, holesPlayed, strokes, toPar: strokes - parPlayed };
  });

  const final = rows.length > 0 && rows.every((r) => r.holesPlayed === 18);
  // When final, strokes and to-par rank identically; mid-round to-par is the fair comparison.
  rows.sort((a, b) => a.toPar - b.toPar || b.holesPlayed - a.holesPlayed);

  const pts = placePoints(rows.length);
  const standings: ScrambleStanding[] = [];
  let i = 0;
  while (i < rows.length) {
    let j = i;
    while (j + 1 < rows.length && rows[j + 1].toPar === rows[i].toPar) j++;
    const share = pts.slice(i, j + 1).reduce((s, p) => s + p, 0) / (j - i + 1);
    for (let k = i; k <= j; k++) {
      standings.push({ ...rows[k], position: i + 1, tied: j > i, points: share });
    }
    i = j + 1;
  }
  return { final, standings };
}
