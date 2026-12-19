import { describe, expect, it } from "vitest";
import { textOn } from "./color";

describe("textOn", () => {
  it("puts dark text on light team colors and cream on dark ones", () => {
    expect(textOn("#c9a14a")).toBe("#141414"); // gold
    expect(textOn("#7fb3e0")).toBe("#141414"); // light blue
    expect(textOn("#f5d000")).toBe("#141414"); // yellow
    expect(textOn("#1b2a5c")).toBe("#faf7f0"); // navy
    expect(textOn("#b3202a")).toBe("#faf7f0"); // crimson
  });
});
