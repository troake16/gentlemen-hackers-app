import { describe, expect, it } from "vitest";
import type { Golfer } from "./db";
import { groupLogins } from "./logins";

const golfer = (id: string) => ({ id, first_name: id, last_name: id }) as Golfer;
const row = (golfer_id: string | null, x: { email?: string; asked?: string; in?: string } = {}) => ({
  golfer_id,
  email: x.email ?? null,
  asked_at: x.asked ?? null,
  last_sign_in_at: x.in ?? null,
  last_active_at: x.in ?? null,
});

describe("groupLogins", () => {
  it("separates this trip, everyone else and unknown emails, signed in first", () => {
    const rows = [row("a"), row("b", { email: "b@x" }), row("c", { email: "c@x", asked: "2027-01-01" }), row("d", { email: "d@x", asked: "2027-01-01", in: "2027-01-02" }), row("e"), row(null, { email: "typo@x" })];
    const g = groupLogins(rows, ["a", "b", "c", "d", "e"].map(golfer), new Set(["a", "b", "c", "d"]));
    expect(g.trip.map((e) => [e.golfer.id, e.state])).toEqual([["d", "signed_in"], ["c", "code_sent"], ["b", "not_yet"], ["a", "no_email"]]);
    expect(g.others.map((e) => e.golfer.id)).toEqual(["e"]);
    expect(g.unknown.map((e) => e.email)).toEqual(["typo@x"]);
  });
});
