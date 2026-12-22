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

interface SendError {
  message: string;
  code?: string;
}

/**
 * Did the database look at this score and say no (round locked, not in the group, bad value)?
 * Anything else, like no signal, a server hiccup or an expired sign-in, is worth trying again.
 */
const isRefusal = (e: SendError) => e.message.includes("row-level security") || /^(P0001|22...|23...)$/.test(e.code ?? "");
const friendly = (message: string) =>
  message.includes("row-level security") ? "This round is locked or you're not in this group." : message;

const sameEntry = (a: ScoreWrite, b: ScoreWrite) => subjectKey(a) === subjectKey(b) && a.strokes === b.strokes;

/** Take rows out of the queue, unless a different score has been entered for the same hole since. */
function dequeue(rows: ScoreWrite[]) {
  const queued = pendingScores();
  const left = queued.filter((q) => !rows.some((r) => sameEntry(q, r)));
  if (left.length !== queued.length) store(left);
}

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
  // An older score for this hole may be on its way right now. Line up behind it so this one lands last.
  const keys = new Set(rows.map(subjectKey));
  if (flushing && pendingScores().some((r) => keys.has(subjectKey(r)))) {
    queue(rows);
    return "queued";
  }
  // This replaces anything still queued for the hole, so the old value can't be sent after it.
  dequeue(pendingScores().filter((r) => keys.has(subjectKey(r))));
  let error: SendError | null = null;
  try {
    ({ error } = await send(rows));
  } catch (e) {
    error = { message: (e as Error).message || "network" };
  }
  if (!error) return "saved";
  if (isRefusal(error)) throw new Error(friendly(error.message));
  queue(rows);
  return "queued";
}

function queue(rows: ScoreWrite[]) {
  const merged = new Map(pendingScores().map((r) => [subjectKey(r), r]));
  rows.forEach((r) => merged.set(subjectKey(r), r));
  store([...merged.values()]);
}

export interface FlushResult {
  /** Rows the server accepted. */
  sent: ScoreWrite[];
  /** Rows still waiting for signal. */
  waiting: number;
  /** Rows the server refused (e.g. the round was locked), dropped from the queue. */
  rejected: number;
  rejectedReason: string | null;
}

let flushing: Promise<FlushResult> | null = null;

/** Signed in? Without a session the server refuses everything, which would throw good scores away. */
async function hasSession() {
  try {
    return !!(await getSupabase().auth.getSession()).data.session;
  } catch {
    return false;
  }
}

/**
 * Try to send anything saved while offline, one hole at a time, so one bad hole
 * can't hold up the rest. Rows the database refuses are dropped and reported; any other failure keeps them for the next try. A score
 * corrected while its old value is being sent stays queued and goes out next.
 */
export function flushQueue(): Promise<FlushResult> {
  flushing ??= (async () => {
    const result: FlushResult = { sent: [], waiting: 0, rejected: 0, rejectedReason: null };
    if (pendingScores().length && SUPABASE_ENABLED && !isPreviewing() && (await hasSession())) {
      let next = pendingScores()[0];
      while (next) {
        const { group_id, hole } = next;
        const batch = pendingScores().filter((r) => r.group_id === group_id && r.hole === hole);
        let error: SendError | null = null;
        try {
          ({ error } = await send(batch));
        } catch (e) {
          error = { message: (e as Error).message || "network" };
        }
        if (error && !isRefusal(error)) break; // keep the rest and try again later
        if (error) {
          result.rejected += batch.length;
          result.rejectedReason = friendly(error.message);
        } else {
          result.sent.push(...batch);
        }
        dequeue(batch);
        next = pendingScores()[0];
      }
    }
    result.waiting = pendingScores().length;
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
