"use client";

import Link from "next/link";
import { Trophy } from "lucide-react";
import { Avatar } from "@/components/avatar";
import { TeamLogo } from "@/components/team-logo";
import { golferHistory, useClubData } from "@/lib/history";

/** Active trip's teams with their golfers, then every member of the club, most trips first (active members first on a tie). */
export function ClubRoster() {
  const d = useClubData();
  if (!d) return null;
  const trip = d.trips.find((t) => t.is_active);
  const teams = d.teams.filter((t) => t.trip_id === trip?.id).sort((a, b) => a.name.localeCompare(b.name));

  const yearOf = (tripId: string) => d.trips.find((t) => t.id === tripId)?.year;
  const members = d.golfers
    .filter((g) => g.role !== "spectator")
    .map((g) => {
      const years = d.members
        .filter((m) => m.golfer_id === g.id)
        .map((m) => yearOf(d.teams.find((t) => t.id === m.team_id)?.trip_id ?? ""))
        .filter((y): y is number => !!y);
      const since = g.first_year ?? (years.length ? Math.min(...years) : null);
      // Trips played: rostered years before the upcoming one.
      const trips = new Set(years.filter((y) => !trip || y < trip.year)).size;
      const titles = golferHistory(d, g.id).trophies.filter((t) => t.kind === "champion").length;
      return { g, since, trips, titles };
    })
    .filter((x) => x.since !== null)
    .sort(
      (a, b) =>
        b.trips - a.trips ||
        Number(b.g.active) - Number(a.g.active) ||
        b.titles - a.titles ||
        a.g.last_name.localeCompare(b.g.last_name) ||
        a.g.first_name.localeCompare(b.g.first_name),
    );

  return (
    <>
      {teams.length > 0 && (
        <section className="px-4 pt-5">
          <h2 className="font-display text-2xl tracking-wide text-navy">{trip?.year} Teams</h2>
          <div className="mt-2 space-y-3">
            {teams.map((team) => {
              const roster = d.members.filter((m) => m.team_id === team.id).map((m) => d.golfers.find((g) => g.id === m.golfer_id)!).filter(Boolean);
              return (
                <div key={team.id} className="rounded-xl border border-navy/10 bg-white p-3 shadow-sm" style={{ borderLeft: `5px solid ${team.color}` }}>
                  <div className="flex items-center gap-3">
                    {team.logo_path && <TeamLogo team={team} size={72} />}
                    <p className="font-semibold text-navy">{team.name}</p>
                  </div>
                  <div className="mt-2 grid grid-cols-4 gap-2">
                    {roster.map((g) => (
                      <Link key={g.id} href={`/golfer/${g.id}`} className="flex flex-col items-center gap-1 text-center">
                        <Avatar golfer={g} size={52} ring={team.captain_id === g.id ? team.color : undefined} />
                        <span className="text-[11px] leading-tight">
                          {g.first_name}
                          <br />
                          {g.last_name}
                          {team.captain_id === g.id && <span className="block text-[9px] font-bold text-crimson">CAPTAIN</span>}
                        </span>
                      </Link>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}
      {members.length > 0 && (
        <section className="px-4 py-5">
          <h2 className="font-display text-2xl tracking-wide text-navy">The Members</h2>
          <p className="text-xs text-ink/50">
            {members.length} Hackers since {Math.min(...members.map((m) => m.since!))}
          </p>
          <div className="mt-2 grid grid-cols-3 gap-2">
            {members.map(({ g, since, trips, titles }) => (
              <Link
                key={g.id}
                href={`/golfer/${g.id}`}
                className="flex flex-col items-center gap-1 rounded-xl border border-navy/10 bg-white px-1 py-3 text-center shadow-sm"
              >
                <Avatar golfer={g} size={56} />
                <span className="text-xs leading-tight font-semibold text-navy">
                  {g.first_name}
                  <br />
                  {g.last_name}
                </span>
                <span className="text-[10px] text-ink/50">Since {since}</span>
                {(titles > 0 || trips > 0) && (
                  <span className="flex items-center gap-1.5 text-[10px] text-ink/60">
                    {trips > 0 && <span>{trips} {trips === 1 ? "trip" : "trips"}</span>}
                    {titles > 0 && (
                      <span className="flex items-center gap-0.5 font-semibold text-navy">
                        <Trophy className="size-3 text-gold" /> {titles}
                      </span>
                    )}
                  </span>
                )}
              </Link>
            ))}
          </div>
        </section>
      )}
    </>
  );
}
