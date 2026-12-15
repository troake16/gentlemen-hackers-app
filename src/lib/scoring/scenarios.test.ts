import { describe, expect, it } from "vitest";
import {
  computeScenarios,
  describeScenario,
  unscheduledMatches,
  type MiniMatchResult,
  type ScoredMatch,
  type TeamStanding,
} from "./index";

/** A standing with the given total, of which `record` points came from Sat/Sun matches. */
function row(teamId: string, total: number, position: number, record = 0, tied = false): TeamStanding {
  return {
    teamId,
    points: { friday: total - record, saturday: record, sunday: 0 },
    total,
    projectedTotal: total,
    matchRecord: { wins: Math.floor(record), losses: 0, halves: record % 1 ? 1 : 0 },
    holesWon: 0,
    position,
    tied,
  };
}

let n = 0;
function match(a: string, b: string, result: Partial<MiniMatchResult> = {}, day: "saturday" | "sunday" = "sunday"): ScoredMatch {
  const id = `m${n++}`;
  return {
    day,
    match: {
      id,
      roundId: "r",
      segment: 1,
      format: "singles",
      sideA: { teamId: a, golferIds: [`${a}1`] },
      sideB: { teamId: b, golferIds: [`${b}1`] },
    },
    result: {
      matchId: id,
      segment: 1,
      state: "not_started",
      holesPlayed: 0,
      holesWonA: 0,
      holesWonB: 0,
      holesHalved: 0,
      margin: 0,
      decided: false,
      pointsA: 0,
      pointsB: 0,
      holes: [],
      status: "",
      ...result,
    },
  };
}

const kinds = (s: ReturnType<typeof computeScenarios>) => Object.fromEntries(s.map((x) => [x.teamId, x.kind]));
const text = (s: ReturnType<typeof computeScenarios>, id: string) =>
  describeScenario(s.find((x) => x.teamId === id)!, (t) => `Team ${t}`);

describe("computeScenarios", () => {
  it("stays quiet until Friday is final", () => {
    expect(computeScenarios([row("A", 4, 1), row("B", 3, 2)], [], false, { A: 18, B: 18 })).toEqual([]);
  });

  it("names the champion once everything is played (2026 final)", () => {
    const s = computeScenarios(
      [row("N", 16, 1, 13.5), row("Mc", 11, 2, 8.5), row("Ma", 11, 3, 7), row("O", 8, 4, 7)],
      [],
      true,
    );
    expect(kinds(s)).toEqual({ N: "champion", Mc: "eliminated", Ma: "eliminated", O: "eliminated" });
    expect(text(s, "N")).toBe("Champions");
  });

  it("gives the leader a clinch number and the chasers a target", () => {
    const sizes = { A: 6, B: 6, C: 6, D: 6 };
    const s = computeScenarios([row("A", 12, 1), row("B", 10, 2), row("C", 9, 3), row("D", 8, 4)], [], true, sizes);
    expect(kinds(s)).toEqual({ A: "can_clinch", B: "chasing", C: "chasing", D: "chasing" });
    // Best rival finish is 10 + 6 = 16, so A needs 4.5 to be clear.
    expect(text(s, "A")).toBe("Clinches with 4.5 more points (6 to play)");
    expect(text(s, "B")).toBe("Needs 2.5 of the last 6 to pass Team A");
    expect(text(s, "D")).toBe("Needs 4.5 of the last 6 to pass Team A");
  });

  it("says when a chaser needs every point", () => {
    const s = computeScenarios([row("A", 12.5, 1), row("B", 7, 2)], [], true, { A: 6, B: 6 });
    expect(text(s, "B")).toBe("Needs all 6 left to pass Team A");
  });

  it("falls back to the tie-breaker when a chaser can only draw level", () => {
    const s = computeScenarios([row("A", 12, 1, 6), row("B", 6, 2, 6)], [], true, { A: 6, B: 6 });
    expect(kinds(s).B).toBe("long_shot");
    expect(text(s, "B")).toBe("Needs all 6 left and the tie-breaker to catch Team A");
  });

  it("clinches and eliminates once a rival can't catch up", () => {
    const s = computeScenarios([row("A", 14, 1), row("B", 11, 2), row("C", 9, 3)], [], true, { A: 2, B: 2, C: 2 });
    expect(kinds(s)).toEqual({ A: "clinched", B: "eliminated", C: "eliminated" });
    expect(text(s, "A")).toBe("Clinched the title");
  });

  it("uses the match record when the best case is a tie on points", () => {
    // B can reach 14 by winning both left; A ends on 14 if it loses both.
    const better = computeScenarios([row("A", 14, 1, 10), row("B", 12, 2, 4)], [match("A", "C"), match("A", "C"), match("B", "C"), match("B", "C")], true);
    expect(kinds(better).A).toBe("clinched");
    const worse = computeScenarios([row("A", 14, 1, 3), row("B", 12, 2, 4)], [match("A", "C"), match("A", "C"), match("B", "C"), match("B", "C")], true);
    expect(kinds(worse).A).not.toBe("clinched");
  });

  it("banks a decided match for the side that leads it", () => {
    const decided = match("A", "B", { state: "in_progress", margin: 4, holesPlayed: 4, decided: true });
    const s = computeScenarios([row("A", 10, 1), row("B", 9, 2)], [decided], true);
    const a = s.find((x) => x.teamId === "A")!;
    expect(a.floor).toBe(11);
    expect(a.remaining).toBe(0);
    expect(kinds(s)).toEqual({ A: "clinched", B: "eliminated" });
  });

  it("calls a tied lead a tied lead", () => {
    const s = computeScenarios([row("A", 10, 1, 0, true), row("B", 10, 1, 0, true), row("C", 6, 3)], [], true, { A: 3, B: 3, C: 3 });
    expect(kinds(s)).toEqual({ A: "tied_lead", B: "tied_lead", C: "eliminated" });
  });
});

describe("unscheduledMatches", () => {
  it("counts matches not yet set up from roster sizes", () => {
    const sat = [match("A", "B", {}, "saturday"), match("A", "B", {}, "saturday"), match("A", "B", {}, "saturday")];
    // 4-man team: 6 Saturday + 12 Sunday matches.
    expect(unscheduledMatches({ A: 4, B: 4, C: 4 }, sat)).toEqual({ A: 15, B: 15, C: 18 });
    // 5 teams of 4 still works per team.
    expect(unscheduledMatches({ E: 4 }, [])).toEqual({ E: 18 });
  });
});
