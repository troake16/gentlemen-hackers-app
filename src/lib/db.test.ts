import { describe, expect, it } from "vitest";
import { shortName } from "./db";

const all = [
  { id: "cj", first_name: "CJ", last_name: "Bordino" },
  { id: "matt", first_name: "Matt", last_name: "Bordino" },
  { id: "tim", first_name: "Tim", last_name: "Roake" },
];

describe("shortName", () => {
  it("uses the last name when it is unique", () => {
    expect(shortName(all[2], all)).toBe("Roake");
  });
  it("tells golfers who share a last name apart", () => {
    expect(shortName(all[0], all)).toBe("CJ Bordino");
    expect(shortName(all[1], all)).toBe("M. Bordino");
  });
  it("returns an empty string for a missing golfer", () => {
    expect(shortName(undefined, all)).toBe("");
  });
});
