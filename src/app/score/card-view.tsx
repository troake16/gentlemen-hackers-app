import { ChevronRight, CloudOff } from "lucide-react";
import { HOLES, type Subject } from "./subjects";

/** Whole card at a glance, for spotting a wrong number. Tap a hole to fix it. */
export function CardView({
  par,
  subjectsAt,
  savedAt,
  queuedHoles,
  onPick,
}: {
  par: number[];
  subjectsAt: (h: number) => Subject[];
  savedAt: (s: Subject, h: number) => number | null;
  queuedHoles: Set<number>;
  onPick: (h: number) => void;
}) {
  return (
    <div className="overflow-hidden rounded-xl border border-navy/15 bg-white shadow-sm">
      {HOLES.map((h) => {
        const subs = subjectsAt(h);
        return (
          <button key={h} onClick={() => onPick(h)} className="flex min-h-12 w-full items-center gap-3 border-b border-navy/10 px-3 py-2 text-left last:border-b-0">
            <span className="w-14 shrink-0">
              <span className="block text-base font-bold text-navy">Hole {h}</span>
              <span className="block text-xs text-ink/60">Par {par[h - 1]}</span>
            </span>
            <span className="flex min-w-0 flex-1 flex-wrap gap-x-3 gap-y-1">
              {subs.map((s) => {
                const v = savedAt(s, h);
                return (
                  <span key={s.key} className="flex items-center gap-1 text-base">
                    <span className="size-2.5 rounded-full" style={{ background: s.color }} />
                    <span className="max-w-24 truncate text-sm text-ink/70">{s.label.split(" & ").map((n) => n.split(" ").pop()).join("/")}</span>
                    <span className={`font-bold ${v === null ? "text-ink/40" : "text-ink"}`}>{v ?? "–"}</span>
                  </span>
                );
              })}
            </span>
            {queuedHoles.has(h) && <CloudOff className="size-4 shrink-0 text-gold" />}
            <ChevronRight className="size-4 shrink-0 text-navy/40" />
          </button>
        );
      })}
    </div>
  );
}
