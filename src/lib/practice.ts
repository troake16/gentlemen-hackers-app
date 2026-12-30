"use client";

import { useSyncExternalStore } from "react";

/**
 * Admin practice mode. While it's on, every database request from this device carries the
 * `x-practice` header, and the database swaps the real active trip for a hidden copy that
 * only the admin can see or change (see supabase/migrations/20261222000100_practice_mode.sql).
 * The switch lives on this device; the separation itself is enforced by the database.
 */
const KEY = "ghgc:practice";
const EVENT = "ghgc:practice";

export const PRACTICE_BLOCKED = "That's shared with the real club, so it can't be changed in practice mode. Exit practice first.";

/** Club-wide tables with no practice copy. */
export const REAL_ONLY_TABLES = new Set(["golfers", "courses", "course_nines", "awards", "articles"]);

export function isPracticing(): boolean {
  if (typeof window === "undefined") return false;
  try {
    return localStorage.getItem(KEY) === "1";
  } catch {
    return false;
  }
}

export function setPracticing(on: boolean) {
  try {
    if (on) localStorage.setItem(KEY, "1");
    else localStorage.removeItem(KEY);
  } catch {
    // Private mode etc: nothing to store, so practice mode stays off.
  }
  window.dispatchEvent(new Event(EVENT));
}

/** Leave practice mode and reload, so nothing from the practice trip stays on screen. */
export function exitPractice() {
  setPracticing(false);
  // eslint-disable-next-line @next/next/no-location-assign-relative-destination -- a full reload is the point
  window.location.assign("/");
}

function subscribe(onChange: () => void) {
  const onStorage = (e: StorageEvent) => e.key === KEY && onChange();
  window.addEventListener(EVENT, onChange);
  window.addEventListener("storage", onStorage);
  return () => {
    window.removeEventListener(EVENT, onChange);
    window.removeEventListener("storage", onStorage);
  };
}

export function usePracticing() {
  return useSyncExternalStore(subscribe, isPracticing, () => false);
}

/** Keeps practice copies of on-device data (offline scores, last-seen trip) apart from the real ones. */
export const practiceKey = (key: string) => (isPracticing() ? `${key}:practice` : key);

/** `fetch` for the Supabase client: marks database requests while practicing. */
export const practiceFetch: typeof fetch = (input, init) => {
  const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
  if (!isPracticing() || !url.includes("/rest/v1/")) return fetch(input, init);
  const headers = new Headers(init?.headers ?? (input instanceof Request ? input.headers : undefined));
  headers.set("x-practice", "1");
  return fetch(input, { ...init, headers });
};

/** Trips the admin can edit right now: only the practice trip while practicing. */
export const editableTrips = <T extends { is_practice?: boolean }>(trips: T[]) => (isPracticing() ? trips.filter((t) => t.is_practice) : trips);
