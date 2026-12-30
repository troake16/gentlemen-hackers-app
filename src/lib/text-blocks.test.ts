import { describe, expect, it } from "vitest";
import { parseBlocks, parseInline } from "./text-blocks";

describe("parseBlocks", () => {
  it("reads headings, bullets, quotes, callouts and dividers on any line", () => {
    expect(parseBlocks("# Big\n## Small\nOne\ntwo\n- a\n- b\nAfter\n> Said it\n> twice\n! Loud\n---\n### Deep")).toEqual([
      { kind: "h1", text: "Big" },
      { kind: "h2", text: "Small" },
      { kind: "p", text: "One\ntwo" },
      { kind: "list", items: ["a", "b"] },
      { kind: "p", text: "After" },
      { kind: "quote", text: "Said it\ntwice" },
      { kind: "callout", text: "Loud" },
      { kind: "rule" },
      { kind: "h2", text: "Deep" },
    ]);
  });
  it("splits paragraphs on blank lines", () => {
    expect(parseBlocks("One\n\nTwo")).toEqual([{ kind: "p", text: "One" }, { kind: "p", text: "Two" }]);
  });
});

describe("parseInline", () => {
  it("reads bold, italic and links", () => {
    expect(parseInline("A **bold** and *soft* [Tim](/golfer/1).")).toEqual([
      { text: "A " },
      { text: "bold", style: "bold" },
      { text: " and " },
      { text: "soft", style: "italic" },
      { text: " " },
      { text: "Tim", href: "/golfer/1" },
      { text: "." },
    ]);
  });
  it("leaves stray asterisks and unsafe links as text", () => {
    for (const s of ["2 * 3 * 4", "[x](javascript:alert(1))", "[x](//evil.com)"]) expect(parseInline(s)).toEqual([{ text: s }]);
  });
});
