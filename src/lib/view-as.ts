"use client";

import { useSyncExternalStore } from "react";

/**
 * Admin "View as golfer" preview. Stored on this device only: either a golfer id or
 * "spectator". It changes what the UI shows (see useMe), never who you are in the
 * database, and while it's on every write from the browser client is blocked.
 */
const KEY = "ghgc:view-as";
const EVENT = "ghgc:view-as";

export const SPECTATOR = "spectator";
/** Stand-in golfer id used when previewing as a spectator. */
export const SPECTATOR_PREVIEW_ID = "preview-spectator";
export const PREVIEW_BLOCKED = "Preview mode: nothing was saved. Exit the preview to make changes.";

export function getViewAs(): string | null {
  if (typeof window === "undefined") return null;
  try {
    return localStorage.getItem(KEY);
  } catch {
    return null;
  }
}

export function setViewAs(value: string | null) {
  try {
    if (value) localStorage.setItem(KEY, value);
    else localStorage.removeItem(KEY);
  } catch {
    // Private mode etc: nothing to store.
  }
  window.dispatchEvent(new Event(EVENT));
}

/** True while an admin is previewing the app as someone else. */
export function isPreviewing() {
  return getViewAs() !== null;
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

export function useViewAs() {
  return useSyncExternalStore(subscribe, getViewAs, () => null);
}
