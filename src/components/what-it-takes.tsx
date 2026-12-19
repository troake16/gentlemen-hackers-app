import { Trophy } from "lucide-react";
import { describeScenario, type TeamScenario } from "@/lib/scoring";

const TONE: Record<TeamScenario["kind"], string> = {
  champion: "font-semibold text-crimson",
  clinched: "font-semibold text-crimson",
  can_clinch: "font-semibold text-navy",
  leading: "text-navy/80",
  tied_lead: "text-navy/80",
  chasing: "text-navy/80",
  long_shot: "text-ink/70",
  waiting: "text-ink/70",
  tiebreak: "text-ink/70",
  eliminated: "text-ink/55",
};

/** The "what it takes" line under a team on the leaderboard. */
export function WhatItTakes({
  scenario,
  teamName,
  className = "",
}: {
  scenario?: TeamScenario;
  teamName: (id: string) => string;
  className?: string;
}) {
  if (!scenario) return null;
  const won = scenario.kind === "champion" || scenario.kind === "clinched";
  return (
    <span className={`flex items-center gap-1 pl-5 text-[11px] leading-tight ${TONE[scenario.kind]} ${className}`}>
      {won && <Trophy className="size-3.5 shrink-0" />}
      {describeScenario(scenario, teamName)}
    </span>
  );
}
