"use client";

import { practiceKey } from "@/lib/practice";
import { getSupabase } from "@/lib/supabase/client";
import { SUPABASE_ENABLED } from "@/lib/supabase/env";
import { isPreviewing, PREVIEW_BLOCKED } from "@/lib/view-as";

export interface ScoreWrite {
  round_id: string;
  group_id: string;
  hole: number;
  golfer_id: string | null;
  side_key: string | null;
  strokes: number;
}

const KEY = "ghgc-pending-scores";
const EVENT = "ghgc:pending-scores";

/** Scores saved on this phone that haven't reached the server yet. */
export function pendingScores(): ScoreWrite[] {
  if (typeof localStorage === "undefined") return [];
  try {
    return JSON.parse(localStorage.getItem(practiceKey(KEY)) ?? "[]");
  } catch {
    return [];
  }
}

function store(rows: ScoreWrite[]) {
  localStorage.setItem(practiceKey(KEY), JSON.stringify(rows));
  window.dispatchEvent(new Event(EVENT));
}

/** Call `fn` whenever the local queue changes (on this tab). */
export function onQueueChange(fn: () => void) {
  window.addEventListener(EVENT, fn);
  return () => window.removeEventListener(EVENT, fn);
}

export const subjectKey = (r: { group_id: string; hole: number; golfer_id: string | null; side_key: string | null }) =>
  `${r.group_id}|${r.hole}|${r.golfer_id ?? r.side_key}`;

async function send(rows: ScoreWrite[]) {
  return getSupabase().from("hole_scores").upsert(rows, { onConflict: "group_id,hole,subject" });
}

const isNetworkError = (message: string) => /fetch|network|Failed|Load failed|timed? ?out/i.test(message);
const friendly = (message: string) =>
  message.includes("row-level security") ? "This round is locked or you're not in this group." : message;

/**
 * Save scores. If there's no signal, they're kept on the phone and sent
 * automatically when the connection comes back. Returns "saved" or "queued",
 * or throws for a real error (e.g. round locked).
 */
export async function saveScores(rows: ScoreWrite[]): Promise<"saved" | "queued"> {
  if (isPreviewing()) throw new Error(PREVIEW_BLOCKED);
  if (!SUPABASE_ENABLED) return "saved"; // local demo mode
  if (typeof navigator !== "undefined" && !navigator.onLine) {
    queue(rows);
    return "queued";
  }
  let error: { message: string } | null = null;
  try {
    ({ error } = await send(rows));
  } catch (e) {
    error = { message: (e as Error).message || "network" };
  }
  if (!error) {
    // A newer save for the same hole wins over anything still queued for it.
    const sent = new Set(rows.map(subjectKey));
    const left = pendingScores().filter((r) => !sent.has(subjectKey(r)));
    if (left.length !== pendingScores().length) store(left);
    return "saved";
  }
  if (isNetworkError(error.message)) {
    queue(rows);
    return "queued";
  }
  throw new Error(friendly(error.message));
}

function queue(rows: ScoreWrite[]) {
  const merged = new Map(pendingScores().map((r) => [subjectKey(r), r]));
  rows.forEach((r) => merged.set(subjectKey(r), r));
  store([...merged.values()]);
}

export function pendingCount() {
  return pendingScores().length;
}

export interface FlushResult {
  /** Rows still waiting for signal. */
  waiting: number;
  /** Rows the server refused (e.g. the round was locked), dropped from the queue. */
  rejected: number;
  rejectedReason: string | null;
}

let flushing: Promise<FlushResult> | null = null;

/**
 * Try to send anything saved while offline, one hole at a time, so one bad hole
 * can't hold up the rest. Rows the server refuses are dropped and reported.
 */
export function flushQueue(): Promise<FlushResult> {
  flushing ??= (async () => {
    const rows = pendingScores();
    const result: FlushResult = { waiting: 0, rejected: 0, rejectedReason: null };
    if (!rows.length || !SUPABASE_ENABLED || isPreviewing()) return { ...result, waiting: rows.length };
    const byHole = new Map<string, ScoreWrite[]>();
    for (const r of rows) byHole.set(`${r.group_id}|${r.hole}`, [...(byHole.get(`${r.group_id}|${r.hole}`) ?? []), r]);
    const keep: ScoreWrite[] = [];
    let offline = false;
    for (const batch of byHole.values()) {
      if (offline) {
        keep.push(...batch);
        continue;
      }
      let error: { message: string } | null = null;
      try {
        ({ error } = await send(batch));
      } catch (e) {
        error = { message: (e as Error).message || "network" };
      }
      if (!error) continue;
      if (isNetworkError(error.message)) {
        offline = true;
        keep.push(...batch);
      } else {
        result.rejected += batch.length;
        result.rejectedReason = friendly(error.message);
      }
    }
    // Keep anything queued while we were sending.
    const sentOrDropped = new Set(rows.map(subjectKey));
    const added = pendingScores().filter((r) => !sentOrDropped.has(subjectKey(r)));
    store([...keep, ...added]);
    result.waiting = keep.length + added.length;
    return result;
  })().finally(() => {
    flushing = null;
  });
  return flushing;
}

/**
 * Remove every score for one hole in a group (e.g. it was entered on the wrong hole).
 * Needs signal; also drops anything for that hole still waiting in the offline queue.
 */
export async function clearHole(groupId: string, hole: number): Promise<void> {
  store(pendingScores().filter((r) => !(r.group_id === groupId && r.hole === hole)));
  if (!SUPABASE_ENABLED) return;
  if (typeof navigator !== "undefined" && !navigator.onLine) throw new Error("No signal. Try clearing again when you're back in range.");
  const { error } = await getSupabase().from("hole_scores").delete().eq("group_id", groupId).eq("hole", hole);
  if (error) throw new Error(friendly(error.message));
}
