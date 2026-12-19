import { TeamLogo } from "@/components/team-logo";
import { WhatItTakes } from "@/components/what-it-takes";
import type { Team } from "@/lib/db";
import type { TeamScenario, TeamStanding } from "@/lib/scoring";

type BoardTeam = Pick<Team, "name" | "color"> & { logo_path?: string | null };

const fmt = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(1));

/**
 * The main team standings: logo, name, day-by-day points on one line, then the total.
 * Sized for reading on a phone in full sun (nothing under 13px, dark text).
 */
export function StandingsBoard({
  standings,
  scenarios,
  team,
}: {
  standings: TeamStanding[];
  scenarios: TeamScenario[];
  team: (id: string) => BoardTeam | undefined;
}) {
  const live = standings.some((s) => s.projectedTotal !== s.total);
  return (
    <div>
      <div className="overflow-hidden rounded-xl border border-navy/15 bg-white shadow-sm">
        {standings.map((s) => {
          const tm = team(s.teamId);
          const r = s.matchRecord;
          const played = r.wins + r.losses + r.halves > 0;
          return (
            <div key={s.teamId} className="border-t border-navy/10 px-3 py-3 first:border-0">
              <div className="flex items-center gap-3">
                <span className="w-7 shrink-0 text-center font-display text-2xl text-navy">{s.tied ? `T${s.position}` : s.position}</span>
                <TeamLogo team={tm} size={48} placeholder />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[17px] leading-tight font-bold text-ink">{tm?.name}</span>
                  <span className="mt-0.5 block text-[13px] text-ink/75 tabular-nums">
                    Fri {fmt(s.points.friday)} · Sat {fmt(s.points.saturday)} · Sun {fmt(s.points.sunday)}
                  </span>
                  {played && (
                    <span className="block text-[13px] text-ink/65 tabular-nums">
                      {r.wins}-{r.losses}-{r.halves} · {s.holesWon} holes won
                    </span>
                  )}
                </span>
                <span className="shrink-0 text-right">
                  <span className="block font-display text-4xl leading-none text-crimson tabular-nums">{fmt(s.total)}</span>
                  {live && s.projectedTotal !== s.total && (
                    <span className="mt-0.5 block text-[13px] font-semibold whitespace-nowrap text-navy">{fmt(s.projectedTotal)} live</span>
                  )}
                </span>
              </div>
              <WhatItTakes className="mt-1.5 pl-[6.25rem]" scenario={scenarios.find((x) => x.teamId === s.teamId)} teamName={(id) => team(id)?.name ?? "the leader"} />
            </div>
          );
        })}
      </div>
      <p className="mt-2 px-1 text-[13px] text-ink/65">
        Tie-breakers: Saturday/Sunday match record, then holes won.{live ? " \u201cLive\u201d = total if every match ended now." : ""}
      </p>
    </div>
  );
}
