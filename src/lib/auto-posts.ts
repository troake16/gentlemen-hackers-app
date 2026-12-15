"use client";

import type { Round } from "@/lib/db";
import { scoreBook, toMiniMatch, type Tournament } from "@/lib/live";
import { FORMAT_LABEL, resolveSideCards, scoreMiniMatch } from "@/lib/scoring";
import { getSupabase } from "@/lib/supabase/client";

/**
 * After a hole is saved, post a Clubhouse "Score Update" for anything that just finished:
 * a 6-hole mini-match, or a Friday team's round. Each event posts once (posts.ref is unique).
 */
export async function postScoreUpdates(t: Tournament, round: Round, groupId: string, hole: number, authorId: string) {
  const rows = t.scores.filter((s) => s.group_id === groupId);
  const book = scoreBook(rows);
  const last = (id: string) => t.golfers.find((g) => g.id === id)?.last_name ?? "";
  const team = (id: string) => t.teams.find((x) => x.id === id)?.name ?? "";
  const posts: { ref: string; body: string }[] = [];

  if (round.format === "team_scramble" && hole === 18) {
    const teamId = t.players.find((p) => p.group_id === groupId)?.team_id;
    const card = teamId ? book.team[teamId] : undefined;
    if (teamId && card && card.every((s) => s !== null)) {
      const total = card.reduce<number>((a, s) => a + (s ?? 0), 0);
      const par = (t.tees.find((x) => x.id === (t.groups.find((g) => g.id === groupId)?.tee_id ?? round.tee_id))?.par ?? []).reduce((a, p) => a + p, 0);
      const diff = par ? total - par : null;
      const toPar = diff === null ? "" : diff === 0 ? " (E)" : diff > 0 ? ` (+${diff})` : ` (${diff})`;
      posts.push({ ref: `scramble:${groupId}:final`, body: `${team(teamId)} posts ${total}${toPar} in the Friday scramble.` });
    }
  }

  for (const m of t.matches.filter((x) => x.group_id === groupId && x.segment * 6 === hole)) {
    const mm = toMiniMatch(m);
    const r = scoreMiniMatch(mm, resolveSideCards(mm, book));
    if (r.state !== "final") continue;
    const a = m.side_a.map(last).join(" & ");
    const b = m.side_b.map(last).join(" & ");
    const holes = `holes ${(m.segment - 1) * 6 + 1}–${m.segment * 6}`;
    const body =
      r.margin === 0
        ? `${a} and ${b} halve ${holes} (${FORMAT_LABEL[m.format]}). Half a point each for ${team(m.team_a_id)} and ${team(m.team_b_id)}.`
        : `${r.margin > 0 ? a : b} win ${holes} ${Math.abs(r.margin)} UP over ${r.margin > 0 ? b : a} (${FORMAT_LABEL[m.format]}). Point to ${team(r.margin > 0 ? m.team_a_id : m.team_b_id)}.`;
    posts.push({ ref: `match:${m.id}:final`, body });
  }

  if (!posts.length) return;
  await getSupabase()
    .from("posts")
    .upsert(
      posts.map((p) => ({ ...p, kind: "score_update", author_id: authorId, trip_id: t.trip.id })),
      { onConflict: "ref", ignoreDuplicates: true },
    );
}
