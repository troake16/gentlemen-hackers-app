"use client";

import type { Round } from "@/lib/db";
import { bigMoments } from "@/lib/big-moments";
import type { Tournament } from "@/lib/live";
import { getSupabase } from "@/lib/supabase/client";
import { SUPABASE_ENABLED } from "@/lib/supabase/env";

/**
 * After a hole is saved, post a Clubhouse "Score Update" for anything worth shouting about:
 * finished or clinched matches, comebacks, birdies, a new leader, a clinched title.
 * Every post also goes out as a push. Each event posts once (posts.ref is unique).
 */
export async function postScoreUpdates(before: Tournament, after: Tournament, round: Round, groupId: string, hole: number, authorId: string) {
  const posts = bigMoments(before, after, round, groupId, hole);
  if (!posts.length || !SUPABASE_ENABLED) return;
  await getSupabase()
    .from("posts")
    .upsert(
      posts.map((p) => ({ ...p, kind: "score_update", author_id: authorId, trip_id: after.trip.id })),
      { onConflict: "ref", ignoreDuplicates: true },
    );
}
