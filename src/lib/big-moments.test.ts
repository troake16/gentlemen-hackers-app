import { describe, expect, it } from "vitest";
import { bigMoments, lateMoments } from "./big-moments";
import { demoTournament } from "./demo-tournament";
import type { Tournament } from "./live";

const PAR = [4, 4, 3, 5, 4, 4, 3, 4, 5, 4, 4, 3, 5, 4, 4, 3, 4, 5];

/** A Sunday foursome with set scores for one golfer pair on holes 1-6. */
function sunday(scoresA: number[], scoresB: number[], upTo: number) {
  const t = demoTournament();
  const round = t.rounds.find((r) => r.day_number === 3)!;
  const match = t.matches.find((m) => m.round_id === round.id && m.segment === 1)!;
  const [a] = match.side_a;
  const [b] = match.side_b;
  const rows = (n: number) =>
    [a, b].flatMap((g, k) =>
      Array.from({ length: n }, (_, i) => ({
        id: `x-${g}-${i}`,
        round_id: round.id,
        group_id: match.group_id,
        hole: i + 1,
        golfer_id: g,
        side_key: null,
        strokes: (k === 0 ? scoresA : scoresB)[i],
        updated_at: "",
      })),
    );
  const before: Tournament = { ...t, scores: [...t.scores, ...rows(upTo - 1)] };
  const after: Tournament = { ...t, scores: [...t.scores, ...rows(upTo)] };
  return { before, after, round, match };
}

describe("bigMoments", () => {
  it("calls a comeback when the winner was 2 down", () => {
    // A loses 1 and 2, then wins 3-6.
    const { before, after, round, match } = sunday([5, 5, 2, 4, 3, 3], [4, 4, 3, 5, 4, 4], 6);
    const posts = bigMoments(before, after, round, match.group_id, 6);
    const final = posts.find((p) => p.ref === `match:${match.id}:final`);
    expect(final?.body).toMatch(/Comeback! .* were 2 down and won holes 1–6 2 UP/);
  });

  it("announces an early clinch once", () => {
    const a = [3, 3, 2, 4, 4, 4];
    const b = [4, 4, 3, 5, 4, 4];
    const { before, after, round, match } = sunday(a, b, 4); // 4 UP thru 4
    const posts = bigMoments(before, after, round, match.group_id, 4);
    expect(posts.some((p) => p.ref === `match:${match.id}:clinched`)).toBe(true);
    const next = sunday(a, b, 5);
    expect(bigMoments(next.before, next.after, round, match.group_id, 5).some((p) => p.ref.endsWith(":clinched"))).toBe(false);
  });

  it("skips the win post after an early clinch", () => {
    const { before, after, round, match } = sunday([3, 3, 2, 4, 4, 4], [4, 4, 3, 5, 4, 4], 6); // clinched thru 4, won 4 UP
    expect(bigMoments(before, after, round, match.group_id, 6).some((p) => p.ref.startsWith(`match:${match.id}:`))).toBe(false);
  });

  it("still posts the win when a match is decided on its last hole", () => {
    const { before, after, round, match } = sunday([3, 4, 3, 5, 4, 4], [4, 4, 3, 5, 4, 4], 6); // 1 UP, decided on 6
    expect(bigMoments(before, after, round, match.group_id, 6).find((p) => p.ref === `match:${match.id}:final`)?.body).toMatch(/win.* 1 UP/);
  });

  it("flags individual birdies but not routine team birdies", () => {
    const { before, after, round, match } = sunday([3, 4, 3, 5, 4, 4], [4, 4, 3, 5, 4, 4], 1);
    expect(bigMoments(before, after, round, match.group_id, 1).filter((p) => p.body.startsWith("🐦"))).toHaveLength(1);

    const t = demoTournament();
    const fri = t.rounds.find((r) => r.day_number === 1)!;
    const g = t.groups.find((x) => x.round_id === fri.id)!;
    const birdie = t.scores.map((s) => (s.group_id === g.id && s.hole === 2 ? { ...s, strokes: PAR[1] - 1 } : s));
    expect(bigMoments(t, { ...t, scores: birdie }, fri, g.id, 2).filter((p) => p.ref.startsWith("hole:"))).toHaveLength(0);
    const eagle = t.scores.map((s) => (s.group_id === g.id && s.hole === 4 ? { ...s, strokes: PAR[3] - 2 } : s));
    expect(bigMoments(t, { ...t, scores: eagle }, fri, g.id, 4).find((p) => p.ref.startsWith("hole:"))?.body).toMatch(/eagle on hole 4/);
  });

  it("posts a lead change when the top team changes", () => {
    const t = demoTournament();
    // Before: no Friday scores at all, so nobody leads. After: Friday is final.
    const fri = t.rounds.find((r) => r.day_number === 1)!;
    const empty: Tournament = { ...t, scores: [] };
    const friday: Tournament = { ...t, scores: t.scores.filter((s) => s.round_id === fri.id) };
    const g = t.groups.find((x) => x.round_id === fri.id)!;
    const posts = bigMoments(empty, friday, fri, g.id, 18);
    expect(posts.some((p) => p.ref.startsWith("lead:") && p.body.startsWith("🚩 New leader: "))).toBe(true);
  });

  it("never doubles 'Team' and reads naturally", () => {
    const t = demoTournament();
    const named: Tournament = { ...t, teams: t.teams.map((x, i) => ({ ...x, name: i % 2 ? `Team ${x.name}` : x.name })) };
    const fri = t.rounds.find((r) => r.day_number === 1)!;
    const g = t.groups.find((x) => x.round_id === fri.id)!;
    const friday: Tournament = { ...named, scores: t.scores.filter((s) => s.round_id === fri.id) };
    const posts = bigMoments({ ...named, scores: [] }, friday, fri, g.id, 18);
    for (const p of posts) expect(p.body).not.toMatch(/Team Team/);
    expect(posts.find((p) => p.ref.startsWith("lead:"))?.body).toMatch(/^🚩 New leader: Team \w+ \([\d.]+\) passes Team \w+ \([\d.]+\)$/);
  });

  it("posts the result when the last score in is for an earlier hole", () => {
    const { after, round, match } = sunday([3, 4, 3, 5, 4, 4], [4, 4, 3, 5, 4, 4], 6);
    const before = { ...after, scores: after.scores.filter((s) => !(s.id.startsWith("x-") && s.hole === 3)) };
    expect(bigMoments(before, after, round, match.group_id, 3).some((p) => p.ref === `match:${match.id}:final`)).toBe(true);
  });
});

describe("lateMoments", () => {
  it("announces a match saved without signal, once", () => {
    const { after, match } = sunday([5, 5, 2, 4, 3, 3], [4, 4, 3, 5, 4, 4], 6);
    const sent = after.scores.filter((s) => s.id.startsWith("x-"));
    const refs = lateMoments(after, sent).map((p) => p.ref);
    expect(refs.filter((r) => r === `match:${match.id}:final`)).toHaveLength(1);
    expect(new Set(refs).size).toBe(refs.length);
    expect(refs.filter((r) => r.startsWith("lead:")).length).toBeLessThanOrEqual(1);
  });

  it("says nothing when nothing was sent", () => {
    expect(lateMoments(demoTournament(), [])).toEqual([]);
  });
});
