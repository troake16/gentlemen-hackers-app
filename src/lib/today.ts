"use client";

import { useSyncExternalStore } from "react";
import type { Round } from "@/lib/db";

/**
 * "Now" for trip-day screens. Adding `?as-of=2027-04-10T09:30` to a URL previews the app
 * as it will look at that moment (handy for testing Home before the trip).
 */
function asOf(): number | null {
  if (typeof window === "undefined") return null;
  const v = new URLSearchParams(window.location.search).get("as-of");
  if (v) {
    const t = new Date(v).getTime();
    if (!Number.isNaN(t)) {
      sessionStorage.setItem("ghgc:as-of", String(t));
      return t;
    }
  }
  const saved = sessionStorage.getItem("ghgc:as-of");
  return saved ? Number(saved) : null;
}

export function currentTime(): number {
  return asOf() ?? Date.now();
}

function subscribe(onTick: () => void) {
  const t = setInterval(onTick, 30_000);
  return () => clearInterval(t);
}

/** Current time, refreshed every 30 seconds. Null during server render. */
export function useNow(): number | null {
  return useSyncExternalStore(subscribe, () => Math.floor(currentTime() / 30_000) * 30_000, () => null);
}

/** YYYY-MM-DD for a timestamp in the phone's time zone. */
export function localDay(ms: number): string {
  const d = new Date(ms);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

/** The round being played on the given day, if any. */
export function roundOn(rounds: Round[], day: string): Round | undefined {
  return rounds.find((r) => r.play_date === day);
}

export const clock = (iso: string) => new Date(iso).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
