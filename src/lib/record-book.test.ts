import { describe, expect, it } from "vitest";
import type { ClubData, HistoricResult } from "./history";
import { aces, bestPartnerships, bestScrambles, bestWinPct, careerWins, mostTitles, perfectWeekends, topWithTies } from "./record-book";

let n = 0;
const row = (kind: string, extra: Partial<HistoricResult>): HistoricResult => ({
  id: `r${n++}`,
  trip_id: "t24",
  kind,
  golfer_id: null,
  opponent_id: null,
  team_name: null,
  value: null,
  outcome: null,
  label: null,
  details: {},
  ...extra,
});
const g = (id: string, last: string) => ({ id, first_name: id.toUpperCase(), last_name: last }) as ClubData["golfers"][number];
const weekend = (golfer: string, value: number, w: number, l: number, h: number, trip = "t24") =>
  row("player_weekend", { golfer_id: golfer, trip_id: trip, value, details: { wins: w, losses: l, halves: h } });

const data = (historic: HistoricResult[], awards: ClubData["awards"] = []): ClubData => ({
  golfers: [g("a", "Rivera"), g("b", "Arthur"), g("c", "Brash"), g("d", "Roake")],
  trips: [{ id: "t24", year: 2024 } as ClubData["trips"][number], { id: "t26", year: 2026 } as ClubData["trips"][number]],
  teams: [],
  members: [],
  awards,
  historic,
  rounds: [],
  groups: [],
  matches: [],
  scores: [],
});

describe("record book", () => {
  it("splits 10-point weekends from 6-0 near misses", () => {
    const d = data([weekend("a", 10, 6, 0, 0), weekend("b", 8.5, 6, 0, 0), weekend("c", 7.5, 4, 0, 2)]);
    const { perfect, nearMisses } = perfectWeekends(d);
    expect(perfect.map((e) => e.golferId)).toEqual(["a"]);
    expect(nearMisses.map((e) => e.golferId)).toEqual(["b"]);
  });

  it("ranks scrambles by score to par and keeps ties", () => {
    const s = (team: string, toPar: number, trip = "t26") => row("friday_scramble", { team_name: team, trip_id: trip, details: { to_par: toPar } });
    const d = data([s("Martin", -4), s("Nichols", -3), s("McManus", -3), s("Bordino", -3, "t24"), s("Orlando", -1)]);
    expect(bestScrambles(d).map((x) => x.teamName)).toEqual(["Martin", "Nichols", "McManus", "Bordino"]);
  });

  it("uses profile career records for wins and win %, with a 12-match minimum", () => {
    const d = data([weekend("a", 6, 6, 0, 0), weekend("b", 6, 9, 3, 0), weekend("c", 6, 10, 5, 1), weekend("d", 3, 3, 9, 0)]);
    expect(careerWins(d).map((e) => e.golferId)).toEqual(["c", "b", "a"]);
    expect(bestWinPct(d).map((e) => e.golferId)).toEqual(["b", "c", "d"]);
  });

  it("credits both partners on each side of a 2v2 match, min 6 together", () => {
    const pm = (outcome: string) =>
      row("pairs_match", { golfer_id: "a", opponent_id: "c", outcome, details: { partner_id: "b", opponent_partner_id: "d" } });
    const d = data([pm("W"), pm("W"), pm("W"), pm("L"), pm("H"), pm("W")]);
    const best = bestPartnerships(d);
    expect(best[0].pair).toEqual(["a", "b"]);
    expect(best[0].rec).toEqual({ w: 4, l: 1, h: 1 });
    expect(best[1].pair).toEqual(["c", "d"]);
    expect(best[1].rec).toEqual({ w: 1, l: 4, h: 1 });
    expect(bestPartnerships(data([pm("W")]))).toEqual([]);
  });

  it("lists hole-in-one awards", () => {
    const d = data([], [{ id: "x", golfer_id: "a", year: 2024, kind: "hole_in_one", note: "Eagle's Landing #5 (Saturday)" }]);
    expect(aces(d).map((a) => a.golfer_id)).toEqual(["a"]);
  });

  it("counts titles from champion team rosters, top 3 plus ties", () => {
    const trip = (id: string, year: number, champ: string) => ({ id, year, champion_team_name: champ }) as ClubData["trips"][number];
    const team = (id: string, trip_id: string, name: string) => ({ id, trip_id, name }) as ClubData["teams"][number];
    const m = (team_id: string, golfer_id: string) => ({ team_id, golfer_id }) as ClubData["members"][number];
    const d: ClubData = {
      ...data([]),
      trips: [trip("t1", 2022, "X"), trip("t2", 2023, "Y"), trip("t3", 2024, "Z")],
      teams: [team("x", "t1", "X"), team("x2", "t1", "Other"), team("y", "t2", "Y"), team("z", "t3", "Z")],
      members: [m("x", "a"), m("y", "a"), m("z", "a"), m("x", "b"), m("y", "b"), m("y", "c"), m("z", "d"), m("x2", "c")],
    };
    const top = mostTitles(d);
    expect(top.map((e) => [e.golferId, e.years])).toEqual([
      ["a", [2022, 2023, 2024]],
      ["b", [2022, 2023]],
      ["c", [2023]],
      ["d", [2024]],
    ]);
  });

  it("topWithTies keeps everyone tied with the last place", () => {
    expect(topWithTies([5, 4, 3, 3, 2], 3, (a, b) => a === b)).toEqual([5, 4, 3, 3]);
  });
});
