import { describe, expect, it } from "vitest";
import type { Round } from "./db";
import { tripPhase } from "./phase";

const round = (d: number, extra: Partial<Round> = {}): Round => ({
  id: `r${d}`,
  trip_id: "t",
  day_number: d,
  play_date: `2027-04-${8 + d}`.replace(/-(\d)$/, "-0$1"),
  format: "team_scramble",
  course_id: null,
  tee_id: null,
  status: "scheduled",
  locked: false,
  ...extra,
});
const trip = { start_date: "2027-04-09", end_date: "2027-04-11" };

describe("tripPhase", () => {
  const rounds = [round(1), round(2), round(3)];
  it("is pre-trip before the first day", () => expect(tripPhase(trip, rounds, "2027-03-01").kind).toBe("pre"));
  it("finds today's round and the next one", () => {
    const p = tripPhase(trip, rounds, "2027-04-10");
    expect(p).toMatchObject({ kind: "day", round: { id: "r2" }, next: { id: "r3" } });
  });
  it("is post-trip once Sunday is locked", () => {
    expect(tripPhase(trip, [round(1), round(2), round(3, { locked: true })], "2027-04-11").kind).toBe("post");
    expect(tripPhase(trip, rounds, "2027-04-12").kind).toBe("post");
  });
});
