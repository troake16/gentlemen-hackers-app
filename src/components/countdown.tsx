"use client";

import { useSyncExternalStore } from "react";

function parts(ms: number) {
  const s = Math.max(0, Math.floor(ms / 1000));
  return { days: Math.floor(s / 86400), hours: Math.floor((s % 86400) / 3600), mins: Math.floor((s % 3600) / 60), secs: s % 60 };
}

function subscribe(onTick: () => void) {
  const t = setInterval(onTick, 1000);
  return () => clearInterval(t);
}

export function Countdown({ target }: { target: string }) {
  // Ticks once a second on the client; renders dashes on the server to avoid hydration mismatch.
  const now = useSyncExternalStore(subscribe, () => Math.floor(Date.now() / 1000) * 1000, () => null);

  const p = now === null ? null : parts(new Date(target).getTime() - now);
  const cells: [string, number | undefined][] = [
    ["Days", p?.days],
    ["Hrs", p?.hours],
    ["Min", p?.mins],
    ["Sec", p?.secs],
  ];
  return (
    <div className="grid grid-cols-4 gap-2">
      {cells.map(([label, value]) => (
        <div key={label} className="rounded-lg bg-navy-deep/60 py-2 text-center">
          <div className="font-display text-4xl leading-none tabular-nums">{value ?? "–"}</div>
          <div className="text-[10px] tracking-widest text-cream/60 uppercase">{label}</div>
        </div>
      ))}
    </div>
  );
}
