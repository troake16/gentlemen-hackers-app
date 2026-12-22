import { type Group, type Round, shortName } from "@/lib/db";
import { toPar } from "@/lib/format";
import { scoreBook, toMiniMatch, type Tournament } from "@/lib/live";
import { resolveSideCards, scoreMiniMatch, segmentOf } from "@/lib/scoring";
import type { MatchRow } from "./subjects";

/** Live status of one mini-match, naming the side that leads ("Roake 2 UP thru 4"). */
export function matchStatus(t: Tournament, m: MatchRow, book: ReturnType<typeof scoreBook>) {
  const last = (id: string) => shortName(t.golfers.find((g) => g.id === id), t.golfers);
  const mm = toMiniMatch(m);
  const r = scoreMiniMatch(mm, resolveSideCards(mm, book));
  const leader = r.margin > 0 ? m.side_a : r.margin < 0 ? m.side_b : null;
  const leadTeam = r.margin > 0 ? m.team_a_id : r.margin < 0 ? m.team_b_id : null;
  return {
    leadSide: r.margin > 0 ? "a" : r.margin < 0 ? "b" : null,
    color: leadTeam ? (t.teams.find((x) => x.id === leadTeam)?.color ?? "#999") : "#999",
    text: r.state === "not_started" ? "Not started" : leader ? `${leader.map(last).join(" & ")} ${r.status.replace(/^Won /, "won ")}` : r.status,
    short: r.state === "not_started" ? "Not started" : r.status.replace(/^Won /, "won "),
  };
}

/** One line per match on these holes: "Roake & Martin v Brash & Kane · 1 UP thru 2", leader in bold. */
export function MatchStrip({ t, round, group, hole, book, par }: { t: Tournament; round: Round; group: Group; hole: number; book: ReturnType<typeof scoreBook>; par: number[] }) {
  const last = (id: string) => shortName(t.golfers.find((g) => g.id === id), t.golfers);
  if (round.format === "team_scramble") {
    const teamId = t.players.find((p) => p.group_id === group.id)?.team_id;
    const card = teamId ? book.team[teamId] : undefined;
    const played = (card ?? []).map((s, i) => (s === null ? null : s - par[i])).filter((d): d is number => d !== null);
    if (!played.length) return null;
    const total = played.reduce((a, b) => a + b, 0);
    return (
      <p className="mt-1 flex items-baseline justify-between rounded-xl bg-white px-3 py-2 shadow-sm">
        <span className="text-sm text-ink/70">Your team</span>
        <span className="font-bold text-navy">
          {total === 0 ? "Even" : toPar(total)} thru {played.length}
        </span>
      </p>
    );
  }
  const seg = segmentOf(hole);
  const live = t.matches.filter((m) => m.group_id === group.id && m.segment === seg);
  if (!live.length) return null;
  return (
    <div className="mt-1 rounded-xl bg-white px-3 py-1.5 shadow-sm">
      {live.map((m) => {
        const st = matchStatus(t, m, book);
        return (
          <p key={m.id} className="flex items-center gap-2 py-0.5 text-sm">
            <span className="size-2.5 shrink-0 rounded-full" style={{ background: st.color }} />
            <span className="min-w-0 flex-1 leading-snug">
              <span className={st.leadSide === "a" ? "font-bold" : ""}>{m.side_a.map(last).join(" & ")}</span> <span className="text-ink/50">v</span>{" "}
              <span className={st.leadSide === "b" ? "font-bold" : ""}>{m.side_b.map(last).join(" & ")}</span>
            </span>
            <span className="shrink-0 font-bold text-navy">{st.short}</span>
          </p>
        );
      })}
    </div>
  );
}
