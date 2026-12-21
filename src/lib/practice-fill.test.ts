import { describe, expect, it } from "vitest";
import { planPracticeFill, type FillInput } from "./practice-fill";

function input(teamCount: number, captains = true): FillInput {
  const golfers = Array.from({ length: teamCount * 4 + 5 }, (_, i) => ({ id: `g${i}`, active: i !== 6, role: i === 7 ? ("spectator" as const) : ("member" as const) }));
  const teams = Array.from({ length: teamCount }, (_, i) => ({ id: `t${i}`, trip_id: "p", name: `T${i}`, color: "#000", logo_path: null, captain_id: null, final_position: null, final_points: null }));
  const formats = ["team_scramble", "pairs_rotation", "singles_rotation"] as const;
  const rounds = formats.map((format, i) => ({ id: `r${i + 1}`, trip_id: "p", day_number: i + 1, play_date: null, format, course_id: null, tee_id: null, status: "scheduled" as const, locked: false }));
  return {
    tripId: "p",
    teams,
    members: captains ? teams.map((t, i) => ({ team_id: t.id, golfer_id: `g${i}`, trip_id: "p" })) : [],
    freeAgentIds: ["g12", "g13"],
    golfers,
    rounds,
    groups: rounds.flatMap((r) => teams.map((_, i) => ({ id: `${r.id}-${i}`, round_id: r.id, name: `G${i}`, tee_time: null, tee_id: null, scorer_id: null, sort: i }))),
    players: [],
  };
}

describe("planPracticeFill", () => {
  it.each([4, 5])("fills %i teams so every golfer plays once a day", (n) => {
    const d = input(n);
    const plan = planPracticeFill(d);
    expect(plan.members).toHaveLength(n * 3);
    const all = [...d.members, ...plan.members];
    expect(new Set(all.map((m) => m.golfer_id)).size).toBe(n * 4);
    expect(all.some((m) => m.golfer_id === "g6" || m.golfer_id === "g7")).toBe(false);
    // Golfers already coming are picked first.
    expect(plan.members.slice(0, 2).map((m) => m.golfer_id)).toEqual(["g12", "g13"]);
    const teamOf = new Map(all.map((m) => [m.golfer_id, m.team_id]));
    for (const r of d.rounds) {
      const ps = plan.players.filter((p) => p.group_id.startsWith(`${r.id}-`));
      expect(new Set(ps.map((p) => p.golfer_id)).size).toBe(n * 4);
      expect(ps.every((p) => teamOf.get(p.golfer_id) === p.team_id)).toBe(true);
    }
    expect(plan.matches.filter((m) => m.round_id === "r2")).toHaveLength(n * 3);
    expect(plan.matches.filter((m) => m.round_id === "r3")).toHaveLength(n * 6);
    expect(plan.matches.every((m) => m.team_a_id !== m.team_b_id)).toBe(true);
  });

  it("leaves a round that already has players alone", () => {
    const d = input(4);
    d.players = [{ group_id: "r2-0", golfer_id: "g0", team_id: "t0", side: "A", seed: null }];
    const plan = planPracticeFill(d);
    expect(plan.players.some((p) => p.group_id.startsWith("r2-"))).toBe(false);
    expect(plan.players.some((p) => p.group_id.startsWith("r1-"))).toBe(true);
  });

  it("does not build half-filled groups when there aren't enough golfers", () => {
    const d = input(4);
    d.golfers = d.golfers.slice(0, 6);
    expect(planPracticeFill(d).players).toEqual([]);
  });
});
