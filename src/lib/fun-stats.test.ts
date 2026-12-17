import { describe, expect, it } from "vitest";
import { funStats, pickStat } from "./fun-stats";
import type { ClubData, HistoricResult } from "./history";

let n = 0;
const row = (kind: string, extra: Partial<HistoricResult>): HistoricResult => ({
  id: `r${n++}`,
  trip_id: "t19",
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
const g = (id: string, first: string, last: string) => ({ id, first_name: first, last_name: last }) as ClubData["golfers"][number];
const trip = (id: string, year: number, champ: string | null = null, mvp: string | null = null) =>
  ({ id, year, name: "Ocean City", champion_team_name: champ, mvp_golfer_id: mvp, is_active: false }) as ClubData["trips"][number];

const data = (historic: HistoricResult[]): ClubData => ({
  golfers: [g("cj", "CJ", "Bordino"), g("mb", "Matt", "Bordino"), g("si", "Dan", "Simkovich"), g("ro", "Tim", "Roake")],
  trips: [trip("t15", 2015), trip("t19", 2019, "Team Orlando", "si"), trip("t22", 2022, "Team Simkovich", "si")],
  teams: [{ id: "x", trip_id: "t15", name: "The Original 6" } as ClubData["teams"][number]],
  members: [{ team_id: "x", golfer_id: "cj" } as ClubData["members"][number]],
  awards: [],
  historic,
  rounds: [],
  groups: [],
  matches: [],
  scores: [],
});
const weekend = (golfer: string, w: number, l: number, h: number, trip = "t19") =>
  row("player_weekend", { golfer_id: golfer, trip_id: trip, value: w + h / 2, details: { wins: w, losses: l, halves: h } });

describe("fun stats", () => {
  it("finds clean sweeps, 0-fers and two-time MVPs with Bordino first initials", () => {
    const d = data([weekend("cj", 6, 0, 0), weekend("ro", 0, 5, 1), weekend("si", 3, 3, 0, "t22")]);
    const texts = funStats(d).map((s) => s.text);
    expect(texts).toContain("CJ Bordino went 6-0-0 in 2019. Not a single match lost.");
    expect(texts).toContain("Roake went 0-5-1 in 2019. Zero match wins all weekend.");
    expect(texts).toContain("Simkovich is the only 2-time MVP (2019, 2022).");
  });

  it("only calls out lopsided singles head-to-heads with 3+ meetings", () => {
    const m = (a: string, b: string, outcome: string) => row("match", { golfer_id: a, opponent_id: b, outcome });
    const d = data([m("cj", "si", "W"), m("si", "cj", "L"), m("cj", "si", "H"), m("ro", "mb", "W"), m("ro", "mb", "W")]);
    const h2h = funStats(d).filter((s) => s.tag === "Head to head");
    expect(h2h.map((s) => s.text)).toEqual(["CJ Bordino is 2-0-1 against Simkovich in Sunday singles."]);
  });

  it("never repeats the stat just shown", () => {
    const stats = [
      { key: "a", group: "x", tag: "", text: "a" },
      { key: "b", group: "x", tag: "", text: "b" },
    ];
    for (let i = 0; i < 20; i++) expect(pickStat(stats, "a")?.key).toBe("b");
    expect(pickStat([])).toBeNull();
  });

  it("picks a kind of stat first so ten head-to-heads don't drown out one title stat", () => {
    const stats = [...Array.from({ length: 10 }, (_, i) => ({ key: `h${i}`, group: "h2h", tag: "", text: "" })), { key: "t", group: "titles", tag: "", text: "" }];
    let titles = 0;
    for (let i = 0; i < 2000; i++) if (pickStat(stats)?.group === "titles") titles++;
    expect(titles).toBeGreaterThan(800);
  });
});
