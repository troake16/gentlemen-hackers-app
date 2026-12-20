"use client";

import Image from "next/image";
import Link from "next/link";
import { Star, Trophy } from "lucide-react";
import { isFoundingTrip } from "@/lib/founding";
import type { Team } from "@/lib/db";
import { useClubData } from "@/lib/history";
import { TeamLogo } from "@/components/team-logo";

/** Years that have a trip logo in /public/brand/trips. Others show the club crest. */
export const TRIP_LOGOS = new Set([2016, 2017, 2018, 2019, 2021, 2022, 2023, 2024, 2025, 2026, 2027]);
export const tripLogo = (year: number) => (TRIP_LOGOS.has(year) ? `/brand/trips/${year}.png` : "/brand/crest.png");

/** Past trips, newest first, each linking to its results page. */
export function TripArchive() {
  const d = useClubData();
  const active = d?.trips.find((t) => t.is_active);
  const past = (d?.trips ?? []).filter((t) => !t.is_active && (!active || t.year < active.year)).sort((a, b) => b.year - a.year);

  return (
    <section className="px-4 py-5">
      {d && past.length === 0 && <p className="text-sm text-ink/50">No past trips yet.</p>}
      <div className="grid grid-cols-2 gap-3">
        {past.map((t) => (
          <Link key={t.id} href={`/club/${t.year}`} className="overflow-hidden rounded-xl border border-navy/10 bg-white shadow-sm">
            <Image src={tripLogo(t.year)} alt={`${t.year} trip logo`} width={320} height={320} className="aspect-square w-full bg-parchment object-contain p-2" />
            <div className="px-3 py-2">
              <p className="font-display text-xl text-navy">{t.year}</p>
              <p className="truncate text-xs text-ink/60">{t.name}</p>
              {isFoundingTrip(t) && (
                <p className="mt-0.5 flex items-center gap-1 truncate text-xs font-semibold text-crimson">
                  <Star className="size-3 shrink-0 text-gold" /> The Original 6
                </p>
              )}
              {t.champion_team_name && (
                <p className="mt-0.5 flex items-center gap-1 truncate text-xs font-semibold text-navy">
                  <Trophy className="size-3 shrink-0 text-gold" /> {t.champion_team_name}
                </p>
              )}
              <TeamStrip teams={d!.teams.filter((x) => x.trip_id === t.id && x.logo_path)} champion={t.champion_team_name} />
            </div>
          </Link>
        ))}
      </div>
    </section>
  );
}

/** Small row of the trip's team logos, champion first. */
function TeamStrip({ teams, champion }: { teams: Team[]; champion: string | null }) {
  if (teams.length === 0) return null;
  const sorted = [...teams].sort((a, b) => Number(b.name === champion) - Number(a.name === champion) || (a.final_position ?? 99) - (b.final_position ?? 99));
  return (
    <div className="mt-1.5 flex flex-wrap items-center gap-1">
      {sorted.map((x) => (
        <TeamLogo key={x.id} team={x} size={28} width="auto" />
      ))}
    </div>
  );
}
