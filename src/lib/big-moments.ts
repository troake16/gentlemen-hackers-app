/**
 * Big moments worth a Clubhouse post (and a push to everyone's phone), worked out by
 * comparing the tournament just before and just after a hole is saved.
 *
 * Each moment carries a `ref` that is the same on every phone that saves the same hole,
 * so two scorers can't post it twice (posts.ref is unique).
 */
import { shortName, teamLabel, type Round } from "@/lib/db";
import { computeBoard, scoreBook, toMiniMatch, type Tournament } from "@/lib/live";
import { FORMAT_LABEL, resolveSideCards, scoreMiniMatch, segmentOf, type MiniMatchResult } from "@/lib/scoring";

export interface Moment {
  ref: string;
  body: string;
}

const holesLabel = (segment: number) => `holes ${(segment - 1) * 6 + 1}–${segment * 6}`;

/** Biggest deficit the eventual winner faced during the match (0 if never behind). */
function worstDeficit(r: MiniMatchResult, winner: "A" | "B") {
  let diff = 0;
  let worst = 0;
  for (const h of r.holes) {
    if (h === null) break;
    if (h === "A") diff++;
    else if (h === "B") diff--;
    const behind = winner === "A" ? -diff : diff;
    worst = Math.max(worst, behind);
  }
  return worst;
}

function leader(board: ReturnType<typeof computeBoard>) {
  const top = board.standings.filter((s) => s.position === 1);
  if (top.length !== 1 || top[0].total === 0) return null;
  return top[0];
}

export function bigMoments(before: Tournament, after: Tournament, round: Round, groupId: string, hole: number): Moment[] {
  const t = after;
  const book = scoreBook(t.scores.filter((s) => s.group_id === groupId));
  const prevBook = scoreBook(before.scores.filter((s) => s.group_id === groupId));
  const last = (id: string) => shortName(t.golfers.find((g) => g.id === id), t.golfers);
  const team = (id: string) => teamLabel(t.teams.find((x) => x.id === id)?.name);
  const par = t.tees.find((x) => x.id === (t.groups.find((g) => g.id === groupId)?.tee_id ?? round.tee_id))?.par ?? [];
  const out: Moment[] = [];

  // Friday: a team's round is in, whichever hole completed the card.
  if (round.format === "team_scramble") {
    const teamId = t.players.find((p) => p.group_id === groupId)?.team_id;
    const card = teamId ? book.team[teamId] : undefined;
    const wasIn = teamId ? prevBook.team[teamId]?.every((s) => s !== null) : false;
    if (teamId && card && !wasIn && card.every((s) => s !== null)) {
      const total = card.reduce<number>((a, s) => a + (s ?? 0), 0);
      const parTotal = par.reduce((a, p) => a + p, 0);
      const diff = parTotal ? total - parTotal : null;
      const toPar = diff === null ? "" : diff === 0 ? " (E)" : diff > 0 ? ` (+${diff})` : ` (${diff})`;
      out.push({ ref: `scramble:${groupId}:final`, body: `${team(teamId)} posts ${total}${toPar} in the Friday scramble.` });
    }
  }

  // Birdies and better. In a scramble or a pair's score a birdie is routine, so only eagles count there.
  const holePar = par[hole - 1];
  if (holePar) {
    for (const s of t.scores.filter((x) => x.group_id === groupId && x.hole === hole)) {
      const individual = s.golfer_id !== null;
      const diff = s.strokes - holePar;
      if (diff > (individual ? -1 : -2)) continue;
      const who = individual
        ? last(s.golfer_id!)
        : round.format === "team_scramble"
          ? team(s.side_key!)
          : s.side_key!.split(":").pop()!.split("+").map(last).filter(Boolean).join(" & ") || team(s.side_key!);
      const what = diff <= -3 ? "an albatross" : diff === -2 ? (s.strokes === 1 ? "a hole-in-one" : "an eagle") : "a birdie";
      const emoji = diff <= -2 ? "🦅" : "🐦";
      out.push({ ref: `hole:${groupId}:${hole}:${s.golfer_id ?? s.side_key}`, body: `${emoji} ${who} ${individual ? "makes" : "make"} ${what} on hole ${hole}${s.strokes === 1 ? "!!" : "."}` });
    }
  }

  // Mini-matches on these holes: clinched early, or finished (comebacks and halves). One result post per match.
  for (const m of t.matches.filter((x) => x.group_id === groupId && x.segment === segmentOf(hole))) {
    const mm = toMiniMatch(m);
    const r = scoreMiniMatch(mm, resolveSideCards(mm, book));
    const was = scoreMiniMatch(mm, resolveSideCards(mm, prevBook));
    const a = m.side_a.map(last).join(" & ");
    const b = m.side_b.map(last).join(" & ");
    const winA = r.margin > 0;
    const w = winA ? a : b;
    const l = winA ? b : a;
    const verb = (names: string) => (names.includes(" & ") ? "" : "s");

    if (r.decided && r.state === "in_progress" && !was.decided) {
      out.push({
        ref: `match:${m.id}:clinched`,
        body: `🔒 ${w} clinch${verb(w) ? "es" : ""} ${holesLabel(m.segment)} against ${l}, ${Math.abs(r.margin)}&${6 - r.holesPlayed}. Point to ${team(winA ? m.team_a_id : m.team_b_id)}.`,
      });
    }
    // A match clinched before its last hole already had its 🔒 post; don't announce the win again.
    if (r.state === "final" && was.state !== "final" && !(r.margin !== 0 && was.decided)) {
      if (r.margin === 0) {
        out.push({ ref: `match:${m.id}:final`, body: `🤝 ${a} and ${b} halve ${holesLabel(m.segment)} (${FORMAT_LABEL[m.format]}). Half a point each for ${team(m.team_a_id)} and ${team(m.team_b_id)}.` });
      } else {
        const comeback = worstDeficit(r, winA ? "A" : "B");
        const lead = comeback >= 2 ? `🔥 Comeback! ${w} were ${comeback} down and won` : `${w} win${verb(w)}`;
        out.push({
          ref: `match:${m.id}:final`,
          body: `${lead} ${holesLabel(m.segment)} ${Math.abs(r.margin)} UP over ${l} (${FORMAT_LABEL[m.format]}). Point to ${team(winA ? m.team_a_id : m.team_b_id)}.`,
        });
      }
    }
  }

  // The weekend standings: a new leader, or the cup is clinched.
  const prevBoard = computeBoard(before);
  const board = computeBoard(after);
  const settled = board.matches.filter((x) => x.result.state === "final").length + (board.friday?.final ? 1 : 0);
  const was = leader(prevBoard);
  const now = leader(board);
  if (now && now.teamId !== was?.teamId) {
    const second = board.standings.find((s) => s.teamId !== now.teamId);
    out.push({
      ref: `lead:${t.trip.id}:${now.teamId}:${settled}`,
      body: `🚩 New leader: ${team(now.teamId)} (${now.total})${second ? ` passes ${team(second.teamId)} (${second.total})` : ""}`,
    });
  }
  const champs = (b: typeof board) => b.scenarios.filter((s) => s.kind === "clinched" || s.kind === "champion").map((s) => s.teamId);
  for (const teamId of champs(board).filter((id) => !champs(prevBoard).includes(id))) {
    out.push({ ref: `cup:${t.trip.id}:${teamId}`, body: `🏆 ${team(teamId)} clinches the ${t.trip.year} title! Nobody can catch them now.` });
  }

  return out;
}

const rowKey = (s: { group_id: string; hole: number; golfer_id: string | null; side_key: string | null }) => `${s.group_id}|${s.hole}|${s.golfer_id ?? s.side_key}`;
const isStandings = (m: Moment) => m.ref.startsWith("lead:") || m.ref.startsWith("cup:");

/**
 * Moments for scores that went out late (saved without signal, sent later). `after` is the
 * tournament with them in. Holes are replayed in order, but the lead is only compared before
 * and after the whole batch, so it isn't announced changing hands on stale scores.
 */
export function lateMoments(after: Tournament, sent: Parameters<typeof rowKey>[0][]): Moment[] {
  const late = new Set(sent.map(rowKey));
  const before = { ...after, scores: after.scores.filter((s) => !late.has(rowKey(s))) };
  const out = new Map<string, Moment>();
  const holes = [...new Map(sent.map((s) => [`${s.group_id}|${s.hole}`, s])).values()].sort((a, b) => a.hole - b.hole);
  let state = before;
  let last: { round: Round; groupId: string; hole: number } | null = null;
  for (const { group_id: groupId, hole } of holes) {
    const round = after.rounds.find((r) => r.id === after.groups.find((g) => g.id === groupId)?.round_id);
    if (!round) continue;
    const added = after.scores.filter((s) => s.group_id === groupId && s.hole === hole && late.has(rowKey(s)));
    const next = { ...state, scores: [...state.scores, ...added] };
    for (const m of bigMoments(state, next, round, groupId, hole)) if (!isStandings(m)) out.set(m.ref, m);
    state = next;
    last = { round, groupId, hole };
  }
  if (last) for (const m of bigMoments(before, after, last.round, last.groupId, last.hole)) if (isStandings(m)) out.set(m.ref, m);
  return [...out.values()];
}
