"use client";

import type { Round } from "@/lib/db";
import { bigMoments, lateMoments, type Moment } from "@/lib/big-moments";
import { fetchTournament, type Tournament } from "@/lib/live";
import type { ScoreWrite } from "@/lib/score-queue";
import { getSupabase } from "@/lib/supabase/client";
import { SUPABASE_ENABLED } from "@/lib/supabase/env";

/**
 * After a hole is saved, post a Clubhouse "Score Update" for anything worth shouting about:
 * finished or clinched matches, comebacks, birdies, a new leader, a clinched title.
 * Every post also goes out as a push. Each event posts once (posts.ref is unique).
 */
export async function postScoreUpdates(before: Tournament, after: Tournament, round: Round, groupId: string, hole: number, authorId: string) {
  await publish(bigMoments(before, after, round, groupId, hole), after, authorId);
}

/** The same, for scores that were saved without signal and have just been sent. */
export async function postLateScoreUpdates(sent: ScoreWrite[]) {
  if (!SUPABASE_ENABLED || !sent.length) return;
  const supabase = getSupabase();
  const userId = (await supabase.auth.getSession()).data.session?.user.id;
  if (!userId) return;
  const [{ data: me }, t] = await Promise.all([supabase.from("golfers").select("id").eq("user_id", userId).maybeSingle(), fetchTournament()]);
  if (me && t) await publish(lateMoments(t, sent), t, (me as { id: string }).id);
}

async function publish(posts: Moment[], t: Tournament, authorId: string) {
  if (!posts.length || !SUPABASE_ENABLED) return;
  await getSupabase()
    .from("posts")
    .upsert(
      posts.map((p) => ({ ...p, kind: "score_update", author_id: authorId, trip_id: t.trip.id })),
      { onConflict: "ref", ignoreDuplicates: true },
    );
}
