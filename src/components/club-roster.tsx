"use client";

import Link from "next/link";
import { Trophy } from "lucide-react";
import { Avatar } from "@/components/avatar";
import { golferName } from "@/lib/db";
import { golferHistory, useClubData } from "@/lib/history";

/** Active trip's teams with their golfers, plus all-time title leaders. */
export function ClubRoster() {
  const d = useClubData();
  if (!d) return null;
  const trip = d.trips.find((t) => t.is_active);
  const teams = d.teams.filter((t) => t.trip_id === trip?.id).sort((a, b) => a.name.localeCompare(b.name));
  const titles = d.golfers
    .map((g) => ({ g, n: golferHistory(d, g.id).trophies.filter((t) => t.kind === "champion").length }))
    .filter((x) => x.n > 0)
    .sort((a, b) => b.n - a.n)
    .slice(0, 5);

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
                  <p className="font-semibold text-navy">{team.name}</p>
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
      {titles.length > 0 && (
        <section className="px-4 pt-5">
          <h2 className="font-display text-2xl tracking-wide text-navy">Most Titles</h2>
          <ul className="mt-2 divide-y divide-navy/5 rounded-xl border border-navy/10 bg-white shadow-sm">
            {titles.map(({ g, n }) => (
              <li key={g.id}>
                <Link href={`/golfer/${g.id}`} className="flex items-center gap-3 px-4 py-2">
                  <Avatar golfer={g} size={32} />
                  <span className="flex-1">{golferName(g)}</span>
                  <span className="flex items-center gap-1 font-semibold text-navy">
                    <Trophy className="size-4 text-gold" /> {n}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}
