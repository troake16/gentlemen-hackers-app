import { Minus, Plus } from "lucide-react";
import type { Subject } from "./subjects";

const SCORE_NAME: Record<number, string> = { [-3]: "Albatross", [-2]: "Eagle", [-1]: "Birdie", 0: "Par", 1: "Bogey", 2: "Double", 3: "Triple" };

const scoreName = (diff: number) => SCORE_NAME[diff] ?? (diff > 0 ? `+${diff}` : `${diff}`);

const CHIP_NAME: Record<number, string> = { [-1]: "Birdie", 0: "Par", 1: "Bogey", 2: "Double" };

/** Two lines per player or pair: name, state and score on top, tap targets below. */
export function ScoreRow({
  subject,
  par,
  value,
  state,
  locked,
  onSet,
}: {
  subject: Subject;
  par: number;
  value: number | null;
  state: "empty" | "draft" | "saved" | "queued";
  locked: boolean;
  onSet: (n: number) => void;
}) {
  const chips = [par - 1, par, par + 1, par + 2].filter((n) => n >= 1);
  const diff = value === null ? null : value - par;
  const offChips = value !== null && !chips.includes(value);
  return (
    <div
      className={`rounded-xl bg-white px-2.5 py-2 shadow-sm ${
        state === "draft" ? "border-2 border-crimson" : state === "empty" ? "border-2 border-dashed border-navy/30" : "border-2 border-navy/15"
      }`}
    >
      <div className="flex h-6 items-center gap-2">
        <span className="h-5 w-1.5 shrink-0 rounded-full" style={{ background: subject.color }} />
        <p className="min-w-0 flex-1 truncate text-base font-semibold">{subject.label}</p>
        <p className={`shrink-0 text-xs font-medium ${state === "draft" ? "text-crimson" : state === "empty" ? "text-ink/60" : "text-emerald-700"}`}>
          {state === "empty" ? "Tap a score" : state === "draft" ? "Not saved" : state === "queued" ? "On phone" : "✓ Saved"}
        </p>
        <p className="w-14 shrink-0 text-right leading-none">
          <span className="font-display text-3xl text-ink">{value ?? "–"}</span>
          {offChips && diff !== null && <span className="block text-[11px] font-semibold text-ink/70">{scoreName(diff)}</span>}
        </p>
      </div>
      {!locked && (
        <div className="mt-1.5 grid grid-cols-6 gap-1.5">
          <button onClick={() => onSet((value ?? par) - 1)} className="flex h-12 items-center justify-center rounded-lg bg-parchment text-navy" aria-label="One fewer">
            <Minus className="size-6" />
          </button>
          {chips.map((n) => (
            <button
              key={n}
              onClick={() => onSet(n)}
              className={`flex h-12 flex-col items-center justify-center rounded-lg leading-none ${value === n ? "bg-navy text-cream" : "border border-navy/20 bg-white text-navy"}`}
            >
              <span className="text-xl font-bold">{n}</span>
              <span className={`mt-0.5 text-[11px] font-medium ${value === n ? "text-cream/85" : "text-ink/60"}`}>{CHIP_NAME[n - par]}</span>
            </button>
          ))}
          {Array.from({ length: 4 - chips.length }, (_, i) => (
            <span key={`pad${i}`} />
          ))}
          <button onClick={() => onSet((value ?? par) + 1)} className="flex h-12 items-center justify-center rounded-lg bg-parchment text-navy" aria-label="One more">
            <Plus className="size-6" />
          </button>
        </div>
      )}
    </div>
  );
}
