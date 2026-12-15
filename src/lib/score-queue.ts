"use client";

import { getSupabase } from "@/lib/supabase/client";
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

function pending(): ScoreWrite[] {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? "[]");
  } catch {
    return [];
  }
}

function store(rows: ScoreWrite[]) {
  localStorage.setItem(KEY, JSON.stringify(rows));
}

const subject = (r: ScoreWrite) => `${r.group_id}|${r.hole}|${r.golfer_id ?? r.side_key}`;

async function send(rows: ScoreWrite[]) {
  return getSupabase().from("hole_scores").upsert(rows, { onConflict: "group_id,hole,subject" });
}

/**
 * Save scores. If there's no signal, they're kept on the phone and sent
 * automatically when the connection comes back. Returns "saved" or "queued",
 * or throws for a real error (e.g. round locked).
 */
export async function saveScores(rows: ScoreWrite[]): Promise<"saved" | "queued"> {
  if (isPreviewing()) throw new Error(PREVIEW_BLOCKED);
  if (typeof navigator !== "undefined" && !navigator.onLine) {
    queue(rows);
    return "queued";
  }
  const { error } = await send(rows);
  if (!error) return "saved";
  if (/fetch|network|Failed/i.test(error.message)) {
    queue(rows);
    return "queued";
  }
  throw new Error(error.message.includes("row-level security") ? "This round is locked or you're not in this group." : error.message);
}

function queue(rows: ScoreWrite[]) {
  const merged = new Map(pending().map((r) => [subject(r), r]));
  rows.forEach((r) => merged.set(subject(r), r));
  store([...merged.values()]);
}

export function pendingCount() {
  return typeof localStorage === "undefined" ? 0 : pending().length;
}

/** Try to send anything saved while offline. */
export async function flushQueue(): Promise<number> {
  const rows = pending();
  if (!rows.length) return 0;
  const { error } = await send(rows);
  if (error) return rows.length;
  store([]);
  return 0;
}

/**
 * Remove every score for one hole in a group (e.g. it was entered on the wrong hole).
 * Needs signal; also drops anything for that hole still waiting in the offline queue.
 */
export async function clearHole(groupId: string, hole: number): Promise<void> {
  store(pending().filter((r) => !(r.group_id === groupId && r.hole === hole)));
  if (typeof navigator !== "undefined" && !navigator.onLine) throw new Error("No signal. Try clearing again when you're back in range.");
  const { error } = await getSupabase().from("hole_scores").delete().eq("group_id", groupId).eq("hole", hole);
  if (error) throw new Error(error.message.includes("row-level security") ? "This round is locked or you're not in this group." : error.message);
}
