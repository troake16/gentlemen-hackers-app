import type { MiniMatchResult } from "@/lib/scoring";

/** One dot per hole in a 6-hole match, colored by the team that won it. */
export function HoleStrip({ holes, colorA, colorB }: { holes: MiniMatchResult["holes"]; colorA: string; colorB: string }) {
  return (
    <div className="flex gap-1.5" aria-label="Hole by hole">
      {holes.map((h, i) => (
        <span
          key={i}
          title={`Hole ${i + 1}`}
          className={`flex size-5 items-center justify-center rounded-full text-[13px] font-bold ${
            h === null ? "border border-dashed border-ink/35" : h === "H" ? "bg-ink/25 text-ink/80" : ""
          }`}
          style={h === "A" ? { background: colorA } : h === "B" ? { background: colorB } : undefined}
        >
          {h === "H" ? "–" : ""}
        </span>
      ))}
    </div>
  );
}
