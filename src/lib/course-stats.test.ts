import { describe, expect, it } from "vitest";
import { courseRecords, courseShortName, golferCourses, sinceText } from "./course-stats";
import { funStats } from "./fun-stats";
import type { ClubData, HistoricResult } from "./history";

let n = 0;
const row = (trip_id: string, kind: string, extra: Partial<HistoricResult>): HistoricResult => ({
  id: `r${n++}`, trip_id, kind, golfer_id: null, opponent_id: null, team_name: null, value: null, outcome: null, label: null, details: {}, ...extra,
});
const course = (trip: string, day: string, name: string) => row(trip, "course", { label: day, details: { course: name } });
const single = (trip: string, segment: number, a: string, b: string, outcome: string) =>
  row(trip, "match", { golfer_id: a, opponent_id: b, outcome, details: { day: "Sunday", segment } });

const data = (over: Partial<ClubData>): ClubData => ({
  golfers: [["ar", "Arthur"], ["ro", "Roake"], ["si", "Simkovich"], ["br", "Brash"]].map(([id, last_name]) => ({ id, first_name: id, last_name })) as ClubData["golfers"],
  trips: [
    { id: "t16", year: 2016 }, { id: "t22", year: 2022 }, { id: "t23", year: 2023 }, { id: "t27", year: 2027, is_active: true },
  ] as ClubData["trips"],
  teams: [], members: [], awards: [], historic: [], rounds: [], groups: [], matches: [], scores: [],
  ...over,
});

const bear = [
  course("t16", "Sunday", "Bear Trap Dunes"),
  course("t22", "Sunday", "Bear Trap Dunes"),
  course("t23", "Sunday", "Bear Trap Dunes"),
  course("t23", "Saturday", "River Run Golf Club"),
  ...["t22", "t23"].flatMap((t) => [1, 2, 3].map((s) => single(t, s, "ar", "ro", "W"))),
  row("t23", "pairs_match", { golfer_id: "si", opponent_id: "ar", outcome: "W", details: { day: "Saturday", segment: 1, partner_id: "br", opponent_partner_id: "ro" } }),
  row("t23", "pairs_match", { golfer_id: "ar", opponent_id: "si", outcome: "L", details: { day: "Saturday", segment: 2, partner_id: "ro", opponent_partner_id: "br" } }),
  row("t23", "pairs_match", { golfer_id: "si", opponent_id: "ar", outcome: "W", details: { day: "Saturday", segment: 3, partner_id: "br", opponent_partner_id: "ro" } }),
];

describe("course stats", () => {
  it("shortens course names", () => {
    expect(["Bay Club - East", "GlenRiddle Golf Club - Man O'War", "Eagle's Landing Golf Course", "Arrowhead Country Club", "Bear Trap Dunes"].map(courseShortName)).toEqual([
      "Bay Club East", "Man O'War", "Eagle's Landing", "Arrowhead", "Bear Trap Dunes",
    ]);
  });

  it("puts each match on the course played that day, for both partners and both sides", () => {
    const d = data({ historic: bear });
    expect(golferCourses(d, "ar").map((c) => [c.course, c.rec, c.years])).toEqual([
      ["Bear Trap Dunes", { w: 6, l: 0, h: 0 }, [2022, 2023]],
      ["River Run Golf Club", { w: 0, l: 3, h: 0 }, [2023]],
    ]);
    expect(golferCourses(d, "br")[0].rec).toEqual({ w: 3, l: 0, h: 0 });
    expect(golferCourses(d, "ar")[0].segments[2]).toEqual({ w: 2, l: 0, h: 0 });
  });

  it("only says since when the club played there before results were kept", () => {
    const d = data({ historic: bear });
    const all = courseRecords(d);
    expect(sinceText(d, all, "Bear Trap Dunes")).toBe(" since 2022");
    expect(sinceText(d, all, "River Run Golf Club")).toBe("");
  });

  it("feeds the stat of the day, including who swept a course on the next trip", () => {
    const texts = funStats(
      data({
        historic: bear,
        courses: [{ id: "c1", name: "River Run Golf Club" }],
        rounds: [{ id: "r2", trip_id: "t27", day_number: 2, course_id: "c1", status: "scheduled", locked: false }] as ClubData["rounds"],
      }),
    ).map((s) => s.text);
    expect(texts).toContain("Arthur is 6-0-0 at Bear Trap Dunes since 2022, the best record there with 6+ matches.");
    expect(texts).toContain("Bear Trap Dunes has not been kind to Roake: 0-6-0 there since 2022.");
    expect(texts).toContain("Simkovich went 3-0-0 the last time we played River Run, in 2023. We're back there in 2027.");
  });
});
