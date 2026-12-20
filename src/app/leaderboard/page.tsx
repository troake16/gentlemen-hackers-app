import type { Metadata } from "next";
import { HoleStrip } from "@/components/hole-strip";
import { PageHeader } from "@/components/page-header";
import { StandingsBoard } from "@/components/standings-board";
import { computeScenarios, computeStandings, FORMAT_LABEL, unscheduledMatches } from "@/lib/scoring";
import { textOn } from "@/lib/color";
import { DEMO_TEAMS, demoBoard } from "@/lib/demo";
import { SUPABASE_ENABLED } from "@/lib/supabase/env";
import { ACTIVE_TRIP } from "@/lib/trip";
import { tripLogo } from "@/lib/trip-logo";
import { LiveLeaderboard } from "./live-leaderboard";

export const metadata: Metadata = { title: "Leaderboard" };

const fmt = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(1));

export default function LeaderboardPage() {
  if (SUPABASE_ENABLED) {
    return (
      <div>
        <PageHeader title="Leaderboard" subtitle="Live team standings and matches" logo={tripLogo(ACTIVE_TRIP.year)} />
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
      <PageHeader title="Leaderboard" subtitle="Demo data until the club database is connected" logo={tripLogo(ACTIVE_TRIP.year)} />

      <section className="px-4 py-5">
        <StandingsBoard standings={standings} scenarios={scenarios} team={(id) => DEMO_TEAMS.find((t) => t.id === id)} />
      </section>

      <section className="space-y-3 px-4 pb-6">
        <h2 className="font-display text-2xl tracking-wide text-navy">Saturday Matches</h2>
        {matches.map(({ match, result }) => {
          const a = team(match.sideA.teamId);
          const b = team(match.sideB.teamId);
          const leader = result.margin > 0 ? a : result.margin < 0 ? b : null;
          return (
            <div key={match.id} className="rounded-xl border border-navy/10 bg-white p-3 shadow-sm">
              <p className="text-[13px] font-semibold tracking-wide text-crimson uppercase">
                Holes {(match.segment - 1) * 6 + 1}–{match.segment * 6} · {FORMAT_LABEL[match.format]}
              </p>
              <div className="mt-1 flex flex-wrap items-center justify-between gap-x-2 gap-y-1">
                <span className="min-w-0 truncate text-sm font-semibold">
                  {a.name} <span className="text-ink/40">vs</span> {b.name}
                </span>
                <span className="flex max-w-full flex-col items-end gap-0.5">
                  <span
                    className="max-w-full rounded-full px-2.5 py-0.5 text-[13px] font-semibold"
                    style={{ background: leader?.color ?? "#6b7280", color: textOn(leader?.color ?? "#6b7280") }}
                  >
                    {leader ? `${leader.name.split(" ")[0]} ` : ""}
                    {leader ? result.status.replace(/^Won /, "won ") : result.status}
                  </span>
                  {result.statusNote && <span className="text-[13px] text-ink/70">{result.statusNote}</span>}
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
