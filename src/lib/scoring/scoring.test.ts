import { describe, expect, it } from "vitest";
import {
  buildSaturdayMatches,
  buildSundayMatches,
  computeGolferStandings,
  computeStandings,
  emptyCard,
  placePoints,
  resolveSideCards,
  scoreMiniMatch,
  scoreScramble,
  sideKey,
  type MiniMatch,
  type ScoreBook,
  type Scorecard,
  type ScoredMatch,
} from "./index";

const PAR = [4, 4, 3, 5, 4, 4, 3, 4, 5, 4, 4, 3, 5, 4, 4, 3, 4, 5];

/** Build an 18-hole card with the given scores starting at `fromHole`. */
function card(scores: number[], fromHole = 1): Scorecard {
  const c = emptyCard();
  scores.forEach((s, i) => (c[fromHole - 1 + i] = s));
  return c;
}

const singles = (segment: 1 | 2 | 3): MiniMatch => ({
  id: `m${segment}`,
  roundId: "r",
  segment,
  format: "singles",
  sideA: { teamId: "A", golferIds: ["a1"] },
  sideB: { teamId: "B", golferIds: ["b1"] },
});

describe("placePoints", () => {
  it("scales with team count", () => {
    expect(placePoints(4)).toEqual([4, 3, 2, 1]);
    expect(placePoints(5)).toEqual([5, 4, 3, 2, 1]);
  });
});

describe("Friday scramble", () => {
  const full = (strokes: number) => card(PAR.map((p, i) => (i === 0 ? p + strokes : p)));

  it("awards 4-3-2-1 with no ties", () => {
    const r = scoreScramble(
      [
        { teamId: "A", card: full(-3) },
        { teamId: "B", card: full(-1) },
        { teamId: "C", card: full(0) },
        { teamId: "D", card: full(-2) },
      ],
      PAR,
    );
    expect(r.final).toBe(true);
    expect(r.standings.map((s) => [s.teamId, s.points])).toEqual([
      ["A", 4],
      ["D", 3],
      ["B", 2],
      ["C", 1],
    ]);
  });

  it("splits points evenly among tied teams", () => {
    const r = scoreScramble(
      [
        { teamId: "A", card: full(-2) },
        { teamId: "B", card: full(-2) },
        { teamId: "C", card: full(0) },
        { teamId: "D", card: full(0) },
      ],
      PAR,
    );
    const pts = Object.fromEntries(r.standings.map((s) => [s.teamId, s.points]));
    expect(pts).toEqual({ A: 3.5, B: 3.5, C: 1.5, D: 1.5 });
    expect(r.standings.every((s) => s.tied)).toBe(true);
    expect(r.standings.map((s) => s.position)).toEqual([1, 1, 3, 3]);
  });

  it("splits a three-way tie", () => {
    const r = scoreScramble(
      [
        { teamId: "A", card: full(-5) },
        { teamId: "B", card: full(0) },
        { teamId: "C", card: full(0) },
        { teamId: "D", card: full(0) },
      ],
      PAR,
    );
    const pts = Object.fromEntries(r.standings.map((s) => [s.teamId, s.points]));
    expect(pts).toEqual({ A: 4, B: 2, C: 2, D: 2 });
  });

  it("ranks mid-round by score to par and is not final", () => {
    const r = scoreScramble(
      [
        { teamId: "A", card: card([3, 3]) }, // -2 thru 2
        { teamId: "B", card: card([4, 4, 2]) }, // -1 thru 3
      ],
      PAR,
    );
    expect(r.final).toBe(false);
    expect(r.standings[0]).toMatchObject({ teamId: "A", toPar: -2, holesPlayed: 2 });
  });
});

describe("6-hole match play", () => {
  it("scores a straightforward win", () => {
    const r = scoreMiniMatch(singles(1), { a: card([4, 4, 3, 5, 4, 4]), b: card([5, 4, 4, 5, 4, 4]) });
    expect(r).toMatchObject({ state: "final", holesWonA: 2, holesWonB: 0, holesHalved: 4, pointsA: 1, pointsB: 0 });
    expect(r.status).toBe("Won 2&1"); // 2 up with 1 to play
    expect(r.statusNote).toBeUndefined(); // finished at the same margin
    expect(r.holes).toEqual(["A", "H", "A", "H", "H", "H"]);
  });

  it("halves an all-square match for 0.5 each", () => {
    const r = scoreMiniMatch(singles(2), { a: card([3, 5, 5, 4, 4, 3], 7), b: card([4, 4, 5, 4, 4, 3], 7) });
    expect(r).toMatchObject({ state: "final", pointsA: 0.5, pointsB: 0.5, status: "Halved" });
  });

  it("flags a match clinched after 4 but keeps counting holes won", () => {
    const r = scoreMiniMatch(singles(3), {
      a: card([3, 3, 3, 3, 6, 6], 13),
      b: card([4, 4, 4, 4, 4, 4], 13),
    });
    expect(r.decided).toBe(true);
    expect(r.holesWonA).toBe(4);
    expect(r.holesWonB).toBe(2);
    expect(r.pointsA).toBe(1);
    expect(r.status).toBe("Won 4&2"); // 4 up with 2 to play
    expect(r.statusNote).toBe("finished 2 UP");
  });

  it("reports live status, dormie and clinched", () => {
    const m = singles(1);
    expect(scoreMiniMatch(m, { a: emptyCard(), b: emptyCard() }).status).toBe("Not started");
    expect(scoreMiniMatch(m, { a: card([4, 4]), b: card([4, 4]) }).status).toBe("All Square thru 2");
    expect(scoreMiniMatch(m, { a: card([3, 3, 3]), b: card([4, 4, 4]) }).status).toBe("3 UP thru 3 (dormie)");
    const clinched = scoreMiniMatch(m, { a: card([3, 3, 3, 3]), b: card([4, 4, 4, 4]) });
    expect(clinched.status).toBe("Won 4&2");
    expect(clinched.statusNote).toBe("4 UP thru 4, playing it out");
    expect(clinched.pointsA).toBe(0); // not banked until all 6 are in
  });

  it("calls a last-hole win by the margin", () => {
    const r = scoreMiniMatch(singles(1), { a: card([4, 4, 4, 4, 4, 3]), b: card([4, 4, 4, 4, 4, 4]) });
    expect(r.status).toBe("Won 1 UP");
    expect(r.statusNote).toBeUndefined();
  });

  it("stops at the first unentered hole", () => {
    const r = scoreMiniMatch(singles(1), { a: card([4, 4, 4, 4]), b: card([5, 5]) });
    expect(r.holesPlayed).toBe(2);
    expect(r.holes).toEqual(["A", "A", null, null, null, null]);
  });
});

describe("Saturday side scoring", () => {
  const pairA = { teamId: "A", golferIds: ["a1", "a2"] };
  const pairB = { teamId: "B", golferIds: ["b1", "b2"] };
  const [scramble, fourBall, altShot] = buildSaturdayMatches("sat", "g1", pairA, pairB);

  it("rotates formats every 6 holes", () => {
    expect([scramble.format, fourBall.format, altShot.format]).toEqual([
      "two_man_scramble",
      "four_ball",
      "modified_alt_shot",
    ]);
  });

  it("uses one team score per pair for scramble, four-ball and alt shot", () => {
    const book: ScoreBook = {
      team: {
        [sideKey(pairA)]: card([4, 4, 4, 4, 4, 4, 5, 4, 5, 5, 5, 5, 4, 4, 4, 4, 4, 4]),
        [sideKey(pairB)]: card([5, 5, 5, 5, 5, 5, 4, 5, 5, 5, 5, 5, 4, 4, 4, 4, 4, 4]),
      },
      golfer: {
        a1: card([5, 6, 5, 5, 5, 5], 7),
        a2: card([6, 4, 6, 6, 6, 6], 7),
        b1: card([4, 5, 5, 5, 5, 5], 7),
        b2: card([7, 7, 7, 7, 7, 7], 7),
      },
    };
    const s = scoreMiniMatch(scramble, resolveSideCards(scramble, book));
    expect(s.pointsA).toBe(1);

    const fb = resolveSideCards(fourBall, book);
    expect(fb.a.slice(6, 12)).toEqual([5, 4, 5, 5, 5, 5]);
    expect(fb.b.slice(6, 12)).toEqual([4, 5, 5, 5, 5, 5]);
    expect(scoreMiniMatch(fourBall, fb).pointsA).toBe(0.5);

    expect(scoreMiniMatch(altShot, resolveSideCards(altShot, book)).status).toBe("Halved");
  });

  it("ignores individual scores in four-ball (only the pair's score counts)", () => {
    const book: ScoreBook = { team: {}, golfer: { a1: card([4], 7), a2: card([4], 7), b1: card([4], 7), b2: card([4], 7) } };
    expect(resolveSideCards(fourBall, book).a[6]).toBeNull();
  });
});

describe("Sunday rotation", () => {
  const seeded = [
    { golferId: "p1", teamId: "T1" },
    { golferId: "p2", teamId: "T2" },
    { golferId: "p3", teamId: "T3" },
    { golferId: "p4", teamId: "T4" },
  ];

  it("follows 1v4/2v3, 1v3/2v4, 1v2/3v4 and everyone plays the other three", () => {
    const ms = buildSundayMatches("sun", "g1", seeded);
    expect(ms.map((m) => `${m.segment}:${m.sideA.golferIds[0]}v${m.sideB.golferIds[0]}`)).toEqual([
      "1:p1vp4",
      "1:p2vp3",
      "2:p1vp3",
      "2:p2vp4",
      "3:p1vp2",
      "3:p3vp4",
    ]);
  });

  it("rejects groups that are not foursomes", () => {
    expect(() => buildSundayMatches("sun", "g1", seeded.slice(0, 3))).toThrow();
  });
});

describe("weekend standings and tie-breakers", () => {
  const final = (m: MiniMatch, a: number[], b: number[]): ScoredMatch => {
    const from = (m.segment - 1) * 6 + 1;
    return { day: "saturday", match: m, result: scoreMiniMatch(m, { a: card(a, from), b: card(b, from) }) };
  };
  const mm = (id: string, seg: 1 | 2 | 3, ta: string, tb: string): MiniMatch => ({
    id,
    roundId: "sat",
    segment: seg,
    format: "singles",
    sideA: { teamId: ta, golferIds: [`${ta}-${id}`] },
    sideB: { teamId: tb, golferIds: [`${tb}-${id}`] },
  });
  const even = [4, 4, 4, 4, 4, 4];

  it("adds Friday and match points and breaks ties by match record then holes won", () => {
    // Friday: A 4, B 3, C 2, D 1.
    const friday = {
      final: true,
      standings: ["A", "B", "C", "D"].map((t, i) => ({
        teamId: t,
        holesPlayed: 18,
        strokes: 0,
        toPar: i,
        position: i + 1,
        tied: false,
        points: 4 - i,
      })),
    };
    const matches = [
      // B beats A, C halves D -> A 4, B 4, C 2.5, D 1.5
      final(mm("1", 1, "A", "B"), [5, 5, 4, 4, 4, 4], even),
      final(mm("2", 1, "C", "D"), even, even),
    ];
    const s = computeStandings(["A", "B", "C", "D"], friday, matches);
    expect(s.map((r) => [r.teamId, r.total])).toEqual([
      ["B", 4],
      ["A", 4],
      ["C", 2.5],
      ["D", 1.5],
    ]);
    // B wins the tie on match record (1-0-0 vs 0-1-0).
    expect(s[0]).toMatchObject({ teamId: "B", position: 1, tied: false });
    expect(s[1]).toMatchObject({ teamId: "A", position: 2 });
  });

  it("uses holes won when match record is level, and shares positions when everything is level", () => {
    const matches = [
      final(mm("1", 1, "A", "B"), [3, 5, 3, 5, 4, 4], [4, 4, 4, 4, 4, 4]), // halved, A won 2 holes, B 2
      final(mm("2", 2, "A", "B"), [3, 4, 4, 4, 4, 4], [4, 3, 4, 4, 4, 4]), // halved, 1 each
      final(mm("3", 1, "C", "D"), [3, 4, 4, 4, 4, 4], [4, 3, 4, 4, 4, 4]), // halved
    ];
    const s = computeStandings(["A", "B", "C", "D"], null, matches);
    expect(s.every((r) => r.total === 0.5 * (r.teamId === "A" || r.teamId === "B" ? 2 : 1))).toBe(true);
    expect(s[0].tied).toBe(true); // A and B fully level
    expect(s[0].position).toBe(1);
    expect(s[1].position).toBe(1);
    expect(s[2].position).toBe(3);
  });

  it("projects in-progress matches without banking them", () => {
    const live: ScoredMatch = {
      day: "sunday",
      match: mm("x", 1, "A", "B"),
      result: scoreMiniMatch(mm("x", 1, "A", "B"), { a: card([3, 3]), b: card([4, 4]) }),
    };
    const s = computeStandings(["A", "B"], null, [live]);
    const a = s.find((r) => r.teamId === "A")!;
    expect(a.total).toBe(0);
    expect(a.projectedTotal).toBe(1);
  });

  it("tracks individual records for MVP", () => {
    const matches = [final(mm("1", 1, "A", "B"), [3, 4, 4, 4, 4, 4], even)];
    const g = computeGolferStandings(matches);
    expect(g[0]).toMatchObject({ golferId: "A-1", points: 1, record: { wins: 1, losses: 0, halves: 0 } });
    expect(g[1]).toMatchObject({ golferId: "B-1", points: 0, record: { wins: 0, losses: 1, halves: 0 } });
  });
});
