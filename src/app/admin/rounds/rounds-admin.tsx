"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Plus } from "lucide-react";
import { Button, ErrorText, Field, inputCls } from "@/components/admin/ui";
import { GOLFER_COLUMNS, type Course, type CourseNine, type Golfer, type Group, type GroupPlayer, type HoleScoreRow, type MatchRow, type Round, ROUND_DAYS, type Team, type TeamMember, type Tee, type Trip } from "@/lib/db";
import { computeBoard } from "@/lib/live";
import { editableTrips } from "@/lib/practice";
import { getSupabase } from "@/lib/supabase/client";
import type { Data } from "./data";
import { RoundCard } from "./round-card";

const addDays = (date: string, n: number) => {
  const d = new Date(`${date}T12:00:00`);
  d.setDate(d.getDate() + n);
  return d.toISOString().slice(0, 10);
};

/**
 * Which teams can fill each Sunday seed, from the standings after Friday and Saturday.
 * A seed lists every team that could hold that spot, so teams tied in the standings
 * share the seeds they cover. `null` when seeding doesn't apply (not exactly four teams).
 */
function sundaySeedTeams(trip: Trip | undefined, data: Data, golfers: Golfer[], tees: Tee[], courses: Course[]): string[][] | null {
  if (!trip || data.teams.length !== 4) return null;
  const sundayRounds = new Set(data.rounds.filter((r) => r.format === "singles_rotation").map((r) => r.id));
  const { standings } = computeBoard({
    trip,
    teams: data.teams,
    members: data.members,
    golfers,
    rounds: data.rounds,
    tees,
    courses,
    groups: data.groups,
    players: data.players,
    matches: data.matches.filter((m) => !sundayRounds.has(m.round_id)),
    scores: data.scores,
  });
  return [1, 2, 3, 4].map((seed) =>
    standings
      .filter((s) => {
        const tiedCount = standings.filter((o) => o.position === s.position).length;
        return s.position <= seed && seed <= s.position + tiedCount - 1;
      })
      .map((s) => s.teamId),
  );
}

export function RoundsAdmin() {
  const [trips, setTrips] = useState<Trip[]>([]);
  const [tripId, setTripId] = useState("");
  const [golfers, setGolfers] = useState<Golfer[]>([]);
  const [courses, setCourses] = useState<Course[]>([]);
  const [tees, setTees] = useState<Tee[]>([]);
  const [nines, setNines] = useState<CourseNine[]>([]);
  const [data, setData] = useState<Data>({ rounds: [], groups: [], players: [], matches: [], teams: [], members: [], scores: [] });
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const supabase = getSupabase();
    (async () => {
      const [{ data: t }, { data: g }, { data: c }, { data: te }, { data: n }] = await Promise.all([
        supabase.from("trips").select("*").order("year", { ascending: false }),
        supabase.from("golfers").select(GOLFER_COLUMNS),
        supabase.from("courses").select("*").order("name"),
        supabase.from("tees").select("*").order("name"),
        supabase.from("course_nines").select("*").order("sort"),
      ]);
      const list = editableTrips((t as Trip[]) ?? []);
      setTrips(list);
      setGolfers((g as Golfer[]) ?? []);
      setCourses((c as Course[]) ?? []);
      setTees((te as Tee[]) ?? []);
      setNines((n as CourseNine[]) ?? []);
      setTripId((list.find((x) => x.is_active) ?? list[0])?.id ?? "");
    })();
  }, []);

  const load = useCallback(async () => {
    if (!tripId) return;
    const supabase = getSupabase();
    const { data: rounds } = await supabase.from("rounds").select("*").eq("trip_id", tripId).order("day_number");
    const roundIds = ((rounds as Round[]) ?? []).map((r) => r.id);
    const seedingRoundIds = ((rounds as Round[]) ?? []).filter((r) => r.format !== "singles_rotation").map((r) => r.id);
    const [{ data: groups }, { data: teams }, { data: members }, { data: matches }, { data: scores }] = await Promise.all([
      supabase.from("groups").select("*").in("round_id", roundIds).order("sort").order("tee_time"),
      supabase.from("teams").select("*").eq("trip_id", tripId).order("name"),
      supabase.from("team_members").select("*").eq("trip_id", tripId),
      supabase.from("matches").select("*").in("round_id", roundIds),
      supabase.from("hole_scores").select("*").in("round_id", seedingRoundIds),
    ]);
    const groupIds = ((groups as Group[]) ?? []).map((g) => g.id);
    const { data: players } = await supabase.from("group_players").select("*").in("group_id", groupIds);
    setData({
      rounds: (rounds as Round[]) ?? [],
      groups: (groups as Group[]) ?? [],
      players: (players as GroupPlayer[]) ?? [],
      matches: (matches as MatchRow[]) ?? [],
      teams: (teams as Team[]) ?? [],
      members: (members as TeamMember[]) ?? [],
      scores: (scores as HoleScoreRow[]) ?? [],
    });
  }, [tripId]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- fetch when trip changes
    load();
  }, [load]);

  const reloadTees = useCallback(async () => {
    const { data: te } = await getSupabase().from("tees").select("*").order("name");
    setTees((te as Tee[]) ?? []);
  }, []);

  const trip = trips.find((t) => t.id === tripId);
  const seedTeams = useMemo(() => sundaySeedTeams(trip, data, golfers, tees, courses), [trip, data, golfers, tees, courses]);
  const missingDays = ROUND_DAYS.filter((d) => !data.rounds.some((r) => r.day_number === d.day));

  async function createRounds() {
    setError(null);
    const { error } = await getSupabase()
      .from("rounds")
      .insert(
        missingDays.map((d) => ({
          trip_id: tripId,
          day_number: d.day,
          format: d.format,
          play_date: trip?.start_date ? addDays(trip.start_date, d.day - 1) : null,
        })),
      );
    if (error) setError(error.message);
    await load();
  }

  return (
    <div className="space-y-4">
      <Field label="Trip">
        <select className={inputCls} value={tripId} onChange={(e) => setTripId(e.target.value)}>
          {trips.map((t) => (
            <option key={t.id} value={t.id}>
              {t.year} · {t.name}
              {t.is_active ? " (active)" : ""}
            </option>
          ))}
        </select>
      </Field>
      <ErrorText error={error} />
      {data.teams.length === 0 && <p className="text-sm text-ink/60">Set up this trip&apos;s teams first (Admin → Teams).</p>}
      {missingDays.length > 0 && (
        <Button onClick={createRounds} className="w-full" disabled={!tripId}>
          <Plus className="size-4" /> Create {missingDays.map((d) => d.label).join(", ")} round{missingDays.length > 1 ? "s" : ""}
        </Button>
      )}
      {data.rounds.map((round) => (
        <RoundCard
          key={round.id}
          round={round}
          data={data}
          golfers={golfers}
          courses={courses}
          tees={tees}
          nines={nines}
          seedTeams={seedTeams}
          onChanged={load}
          onTeesChanged={reloadTees}
          onError={setError}
        />
      ))}
    </div>
  );
}
