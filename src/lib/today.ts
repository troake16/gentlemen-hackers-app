"use client";

import { useSyncExternalStore } from "react";
import type { Round } from "@/lib/db";

const AS_OF_KEY = "ghgc:as-of";
const AS_OF_EVENT = "ghgc:as-of";

/**
 * "Now" for trip-day screens. Adding `?as-of=2027-04-10T09:30` to a URL, or picking a moment
 * in the admin "Preview a day" tool, previews the app as it will look at that moment (handy
 * for testing Home before the trip). Kept for this app session only.
 */
export function getAsOf(): number | null {
  if (typeof window === "undefined") return null;
  const v = new URLSearchParams(window.location.search).get("as-of");
  if (v) {
    const t = new Date(v).getTime();
    if (!Number.isNaN(t)) {
      sessionStorage.setItem(AS_OF_KEY, String(t));
      return t;
    }
  }
  const saved = sessionStorage.getItem(AS_OF_KEY);
  return saved ? Number(saved) : null;
}

/** Start (a timestamp) or stop (null) previewing the app at another moment. */
export function setAsOf(ms: number | null) {
  try {
    if (ms === null) sessionStorage.removeItem(AS_OF_KEY);
    else sessionStorage.setItem(AS_OF_KEY, String(ms));
  } catch {
    // Private mode etc: nothing to store.
  }
  if (ms === null && new URLSearchParams(window.location.search).has("as-of")) {
    const url = new URL(window.location.href);
    url.searchParams.delete("as-of");
    window.history.replaceState(null, "", url);
  }
  window.dispatchEvent(new Event(AS_OF_EVENT));
}

export function currentTime(): number {
  return getAsOf() ?? Date.now();
}

function subscribe(onTick: () => void) {
  const t = setInterval(onTick, 30_000);
  window.addEventListener(AS_OF_EVENT, onTick);
  return () => {
    clearInterval(t);
    window.removeEventListener(AS_OF_EVENT, onTick);
  };
}

/** Current time, refreshed every 30 seconds. Null during server render. */
export function useNow(): number | null {
  return useSyncExternalStore(subscribe, () => Math.floor(currentTime() / 30_000) * 30_000, () => null);
}

/** The previewed moment, or null when showing real time. */
export function useAsOf(): number | null {
  return useSyncExternalStore(subscribe, getAsOf, () => null);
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
