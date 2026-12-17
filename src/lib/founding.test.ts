import { describe, expect, it } from "vitest";
import { originalSix } from "./founding";
import type { ClubData } from "./history";
import { mostTitles } from "./record-book";

const d = {
  golfers: [{ id: "a" }, { id: "b" }, { id: "c" }],
  trips: [
    { id: "t15", year: 2015, champion_team_name: null },
    { id: "t16", year: 2016, champion_team_name: "X" },
  ],
  teams: [
    { id: "o6", trip_id: "t15", name: "The Original 6" },
    { id: "x", trip_id: "t16", name: "X" },
  ],
  members: [
    { team_id: "o6", golfer_id: "a", trip_id: "t15" },
    { team_id: "o6", golfer_id: "b", trip_id: "t15" },
    { team_id: "x", golfer_id: "c", trip_id: "t16" },
  ],
  awards: [],
  historic: [],
  rounds: [],
  groups: [],
  matches: [],
  scores: [],
} as unknown as ClubData;

describe("founding trip", () => {
  it("lists the Original 6 from the 2015 roster", () => {
    expect([...originalSix(d)].sort()).toEqual(["a", "b"]);
  });
  it("never counts as a title", () => {
    expect(mostTitles(d).map((e) => e.golferId)).toEqual(["c"]);
  });
});
