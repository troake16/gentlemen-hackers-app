"use client";

import { useEffect, useRef } from "react";
import { HOLES } from "./subjects";

/** One scrollable row of 18, kept centered on the current hole. Colors show what's saved. */
export function HoleGrid({
  hole,
  done,
  partial,
  queuedHoles,
  onPick,
}: {
  hole: number;
  done: (h: number) => boolean;
  partial: (h: number) => boolean;
  queuedHoles: Set<number>;
  onPick: (h: number) => void;
}) {
  const strip = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = strip.current;
    const btn = el?.querySelector<HTMLElement>(`[data-hole="${hole}"]`);
    if (el && btn) el.scrollTo({ left: btn.offsetLeft - el.clientWidth / 2 + btn.offsetWidth / 2, behavior: "smooth" });
  }, [hole]);
  return (
    <div ref={strip} className="-mx-4 flex gap-1 overflow-x-auto px-4 py-1.5 [scrollbar-width:none]">
      {HOLES.map((h) => {
        const state = queuedHoles.has(h) ? "queued" : done(h) ? "done" : partial(h) ? "partial" : "empty";
        return (
          <button
            key={h}
            data-hole={h}
            onClick={() => onPick(h)}
            aria-label={`Hole ${h}${state === "done" ? ", saved" : state === "queued" ? ", waiting for signal" : ""}`}
            className={`relative flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-base font-bold ${
              h === hole ? "ring-3 ring-crimson ring-offset-1" : ""
            } ${
              state === "done"
                ? "bg-navy text-cream"
                : state === "queued"
                  ? "bg-gold text-ink"
                  : state === "partial"
                    ? "bg-navy/25 text-navy"
                    : "border border-navy/20 bg-white text-ink/70"
            }`}
          >
            {h}
          </button>
        );
      })}
    </div>
  );
}

export function HoleLegend() {
  return (
    <p className="flex flex-wrap justify-center gap-x-3 text-xs text-ink/70">
      <span className="flex items-center gap-1">
        <span className="size-3 rounded-sm bg-navy" /> Saved
      </span>
      <span className="flex items-center gap-1">
        <span className="size-3 rounded-sm bg-gold" /> Waiting for signal
      </span>
      <span className="flex items-center gap-1">
        <span className="size-3 rounded-sm border border-navy/30 bg-white" /> Not scored
      </span>
    </p>
  );
}
