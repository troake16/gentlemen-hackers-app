"use client";

import { useEffect, useState } from "react";
import { Clock, Home, MapPin, Navigation } from "lucide-react";
import { golferName, ROUND_DAYS, type Course, type Golfer, type Group, type GroupPlayer, type Round, type Team, type Tee, type Trip } from "@/lib/db";
import { CoursePhotos } from "@/components/course-photos";
import { coursePhotos } from "@/lib/storage";
import { getSupabase } from "@/lib/supabase/client";
import { SUPABASE_ENABLED } from "@/lib/supabase/env";

const maps = (q: string) => ({
  apple: `https://maps.apple.com/?q=${encodeURIComponent(q)}`,
  google: `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(q)}`,
});

const time = (iso: string) => new Date(iso).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
const date = (d: string) => new Date(`${d}T12:00:00`).toLocaleDateString([], { weekday: "long", month: "long", day: "numeric" });

interface Schedule {
  trip: Trip;
  rounds: Round[];
  courses: Course[];
  tees: Tee[];
  groups: Group[];
  players: GroupPlayer[];
  golfers: Golfer[];
  teams: Team[];
}

function MapButtons({ query }: { query: string }) {
  const m = maps(query);
  return (
    <div className="mt-3 flex gap-2 text-sm font-semibold">
      <a href={m.apple} className="flex items-center gap-1 rounded-lg bg-navy px-3 py-2 text-cream">
        <MapPin className="size-4" /> Apple Maps
      </a>
      <a href={m.google} className="flex items-center gap-1 rounded-lg border border-navy px-3 py-2 text-navy">
        <Navigation className="size-4" /> Google Maps
      </a>
    </div>
  );
}

export function TripSchedule() {
  const [s, setS] = useState<Schedule | null | undefined>(undefined);

  useEffect(() => {
    if (!SUPABASE_ENABLED) return;
    const supabase = getSupabase();
    (async () => {
      const { data: trip } = await supabase.from("trips").select("*").eq("is_active", true).maybeSingle();
      if (!trip) return setS(null);
      const { data: rounds } = await supabase.from("rounds").select("*").eq("trip_id", trip.id).order("day_number");
      const roundIds = (rounds ?? []).map((r: Round) => r.id);
      const [courses, tees, groups, golfers, teams] = await Promise.all([
        supabase.from("courses").select("*"),
        supabase.from("tees").select("*"),
        supabase.from("groups").select("*").in("round_id", roundIds).order("tee_time"),
        supabase.from("golfers").select("*"),
        supabase.from("teams").select("*").eq("trip_id", trip.id),
      ]);
      const groupIds = (groups.data ?? []).map((g: Group) => g.id);
      const { data: players } = await supabase.from("group_players").select("*").in("group_id", groupIds);
      setS({
        trip: trip as Trip,
        rounds: (rounds as Round[]) ?? [],
        courses: (courses.data as Course[]) ?? [],
        tees: (tees.data as Tee[]) ?? [],
        groups: (groups.data as Group[]) ?? [],
        players: (players as GroupPlayer[]) ?? [],
        golfers: (golfers.data as Golfer[]) ?? [],
        teams: (teams.data as Team[]) ?? [],
      });
    })();
  }, []);

  if (!SUPABASE_ENABLED || s === undefined) return null;
  if (s === null) return <p className="px-5 py-8 text-center text-ink/60">No active trip yet.</p>;

  const { trip } = s;
  return (
    <section className="space-y-3 px-4 py-5">
      {(trip.lodging.name || trip.lodging.address) && (
        <div className="rounded-xl border border-navy/10 bg-white p-4 shadow-sm">
          <p className="flex items-center gap-1 text-xs font-semibold tracking-wider text-crimson uppercase">
            <Home className="size-3" /> Lodging
          </p>
          <p className="font-display text-2xl text-navy">{trip.lodging.name || "Home Base"}</p>
          {trip.lodging.address && <p className="text-sm text-ink/60">{trip.lodging.address}</p>}
          {trip.lodging.notes && <p className="mt-2 text-sm whitespace-pre-line">{trip.lodging.notes}</p>}
          {trip.lodging.address && <MapButtons query={trip.lodging.address} />}
        </div>
      )}

      {s.rounds.map((r) => {
        const day = ROUND_DAYS.find((d) => d.day === r.day_number);
        const course = s.courses.find((c) => c.id === r.course_id);
        const tee = s.tees.find((t) => t.id === r.tee_id);
        const groups = s.groups.filter((g) => g.round_id === r.id);
        return (
          <div key={r.id} className="overflow-hidden rounded-xl border border-navy/10 bg-white shadow-sm">
            <CoursePhotos name={course?.name ?? "Course TBD"} photos={coursePhotos(course)} kicker={r.play_date ? date(r.play_date) : day?.label} />
            <div className="p-4">
              <p className="text-base font-semibold text-navy">
                {day?.blurb}
                {tee && <span className="font-normal text-ink/60"> · {tee.name} tees</span>}
              </p>
              {course?.blurb && <p className="mt-1 text-sm text-ink/75">{course.blurb}</p>}
              {course?.address && <p className="mt-1 text-sm text-ink/60">{course.address}</p>}
              {groups.length > 0 && (
                <ul className="mt-3 space-y-2">
                  {groups.map((g) => {
                    const gp = s.players.filter((p) => p.group_id === g.id).sort((a, b) => (a.side ?? "").localeCompare(b.side ?? "") || (a.seed ?? 0) - (b.seed ?? 0));
                    const gTee = s.tees.find((t) => t.id === g.tee_id);
                    return (
                      <li key={g.id} className="rounded-lg bg-parchment/60 px-3 py-2">
                        <p className="flex items-center gap-1 text-sm font-semibold text-navy">
                          <Clock className="size-3.5" /> {g.tee_time ? time(g.tee_time) : "Tee time TBD"} · {g.name}
                          {gTee && <span className="font-normal text-ink/50"> · {gTee.name}</span>}
                        </p>
                        {gp.length === 0 && <p className="text-sm text-ink/50">Players TBD</p>}
                        <p className="text-sm">
                          {gp.map((p, i) => {
                            const team = s.teams.find((t) => t.id === p.team_id);
                            const golfer = s.golfers.find((x) => x.id === p.golfer_id);
                            return (
                              <span key={p.golfer_id}>
                                {i > 0 && (r.format === "pairs_rotation" && i === 2 ? " vs " : ", ")}
                                <span className="mr-0.5 inline-block size-2 rounded-full" style={{ background: team?.color }} />
                                {golfer ? golferName(golfer) : ""}
                              </span>
                            );
                          })}
                        </p>
                      </li>
                    );
                  })}
                </ul>
              )}
              {course && <MapButtons query={course.address || `${course.name}, ${trip.location ?? ""}`} />}
            </div>
          </div>
        );
      })}
    </section>
  );
}
