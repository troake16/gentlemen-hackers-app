import type { Metadata } from "next";
import { HoleStrip } from "@/components/hole-strip";
import { PageHeader } from "@/components/page-header";
import { WhatItTakes } from "@/components/what-it-takes";
import { computeScenarios, computeStandings, FORMAT_LABEL, unscheduledMatches } from "@/lib/scoring";
import { DEMO_TEAMS, demoBoard } from "@/lib/demo";
import { SUPABASE_ENABLED } from "@/lib/supabase/env";
import { LiveLeaderboard } from "./live-leaderboard";

export const metadata: Metadata = { title: "Leaderboard" };

const fmt = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(1));

export default function LeaderboardPage() {
  if (SUPABASE_ENABLED) {
    return (
      <div>
        <PageHeader title="Leaderboard" subtitle="Live team standings and matches" />
        <LiveLeaderboard />
      </div>
    );
  }
  return <DemoLeaderboard />;
}

function DemoLeaderboard() {
  const { friday, matches } = demoBoard();
  const standings = computeStandings(DEMO_TEAMS.map((t) => t.id), friday, matches);
  const team = (id: string) => DEMO_TEAMS.find((t) => t.id === id)!;
  const scenarios = computeScenarios(
    standings,
    matches,
    friday.final,
    unscheduledMatches(Object.fromEntries(DEMO_TEAMS.map((t) => [t.id, 4])), matches),
  );

  return (
    <div>
      <PageHeader title="Leaderboard" subtitle="Demo data until the club database is connected" />

      <section className="px-4 py-5">
        <div className="overflow-hidden rounded-xl border border-navy/10 bg-white shadow-sm">
          <div className="grid grid-cols-[2rem_1fr_repeat(3,2.25rem)_3rem] items-center gap-1 bg-parchment px-3 py-2 text-[11px] font-semibold tracking-wider text-navy/70 uppercase">
            <span>Pos</span>
            <span>Team</span>
            <span className="text-center">Fri</span>
            <span className="text-center">Sat</span>
            <span className="text-center">Sun</span>
            <span className="text-right">Tot</span>
          </div>
          {standings.map((s) => {
            const t = team(s.teamId);
            return (
              <div
                key={s.teamId}
                className="grid grid-cols-[2rem_1fr_repeat(3,2.25rem)_3rem] items-center gap-1 border-t border-navy/5 px-3 py-3"
              >
                <span className="font-display text-2xl text-navy">{s.tied ? `T${s.position}` : s.position}</span>
                <span className="flex min-w-0 items-center gap-2">
                  <span className="size-3 shrink-0 rounded-full" style={{ background: t.color }} />
                  <span className="truncate font-semibold">{t.name}</span>
                </span>
                <span className="text-center tabular-nums">{fmt(s.points.friday)}</span>
                <span className="text-center tabular-nums">{fmt(s.points.saturday)}</span>
                <span className="text-center tabular-nums">{fmt(s.points.sunday)}</span>
                <span className="text-right">
                  <span className="font-display text-2xl text-crimson tabular-nums">{fmt(s.total)}</span>
                  {s.projectedTotal !== s.total && (
                    <span className="block text-[10px] text-ink/50">proj {fmt(s.projectedTotal)}</span>
                  )}
                </span>
                <WhatItTakes
                  className="col-span-5 col-start-2 -mt-1"
                  scenario={scenarios.find((x) => x.teamId === s.teamId)}
                  teamName={(id) => team(id).name}
                />
              </div>
            );
          })}
        </div>
        <p className="mt-2 px-1 text-xs text-ink/50">
          Tie-breakers: Saturday/Sunday match record, then holes won.
        </p>
      </section>

      <section className="space-y-3 px-4 pb-6">
        <h2 className="font-display text-2xl tracking-wide text-navy">Saturday Matches</h2>
        {matches.map(({ match, result }) => {
          const a = team(match.sideA.teamId);
          const b = team(match.sideB.teamId);
          const leader = result.margin > 0 ? a : result.margin < 0 ? b : null;
          return (
            <div key={match.id} className="rounded-xl border border-navy/10 bg-white p-3 shadow-sm">
              <p className="text-[11px] font-semibold tracking-wider text-crimson uppercase">
                Holes {(match.segment - 1) * 6 + 1}–{match.segment * 6} · {FORMAT_LABEL[match.format]}
              </p>
              <div className="mt-1 flex flex-wrap items-center justify-between gap-x-2 gap-y-1">
                <span className="min-w-0 truncate text-sm font-semibold">
                  {a.name} <span className="text-ink/40">vs</span> {b.name}
                </span>
                <span className="flex max-w-full flex-col items-end gap-0.5">
                  <span
                    className="max-w-full rounded-full px-2 py-0.5 text-xs font-semibold text-cream"
                    style={{ background: leader?.color ?? "#6b7280" }}
                  >
                    {leader ? `${leader.name.split(" ")[0]} ` : ""}
                    {leader ? result.status.replace(/^Won /, "won ") : result.status}
                  </span>
                  {result.statusNote && <span className="text-[11px] text-ink/60">{result.statusNote}</span>}
                </span>
              </div>
              <div className="mt-2">
                <HoleStrip holes={result.holes} colorA={a.color} colorB={b.color} />
              </div>
            </div>
          );
        })}
      </section>
    </div>
  );
}
