import { describe, expect, it } from "vitest";
import { smallLogoPath } from "./storage";

describe("smallLogoPath", () => {
  it("swaps a 2027 crest for its mascot mark and leaves every other logo alone", () => {
    expect(smallLogoPath("/brand/teams/2027/team-brash.webp")).toBe("/brand/teams/2027/team-brash-mark.webp");
    expect(smallLogoPath("/brand/teams/2026/team-martin.webp")).toBe("/brand/teams/2026/team-martin.webp");
    expect(smallLogoPath("teams/abc.png")).toBe("teams/abc.png");
    expect(smallLogoPath(null)).toBeNull();
  });
});
