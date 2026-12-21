"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Lock, Plus, Trash2, Unlock } from "lucide-react";
import { Button, ErrorText, Field, inputCls } from "@/components/admin/ui";
import {
  golferName,
  ROUND_DAYS,
  type Course,
  type CourseNine,
  type Golfer,
  type Group,
  type GroupPlayer,
  type HoleScoreRow,
  type MatchRow,
  type Round,
  type Team,
  type TeamMember,
  type Tee,
  type Trip,
} from "@/lib/db";
import { buildSaturdayMatches, buildSundayMatches, FORMAT_LABEL, type MiniMatch } from "@/lib/scoring";
import { buildComboTee, comboTeeName, sharedTeeNames } from "@/lib/nines";
import { computeBoard } from "@/lib/live";
import { editableTrips } from "@/lib/practice";
import { getSupabase } from "@/lib/supabase/client";

const toLocalInput = (iso: string | null) => {
  if (!iso) return "";
  const d = new Date(iso);
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
};
const fromLocalInput = (v: string) => (v ? new Date(v).toISOString() : null);
/** "HH:MM" on the device's clock for a stored tee time. */
const toTimeInput = (iso: string | null) => toLocalInput(iso).slice(11, 16);
const addMinutes = (iso: string, n: number) => new Date(new Date(iso).getTime() + n * 60000).toISOString();
const addDays = (date: string, n: number) => {
  const d = new Date(`${date}T12:00:00`);
  d.setDate(d.getDate() + n);
  return d.toISOString().slice(0, 10);
};

interface Data {
  rounds: Round[];
  groups: Group[];
  players: GroupPlayer[];
  matches: MatchRow[];
  teams: Team[];
  members: TeamMember[];
  /** Friday and Saturday scores, for seeding Sunday by the standings. */
  scores: HoleScoreRow[];
}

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
        supabase.from("golfers").select("*"),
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

function RoundCard({
  round,
  data,
  golfers,
  courses,
  tees,
  nines,
  seedTeams,
  onChanged,
  onTeesChanged,
  onError,
}: {
  round: Round;
  data: Data;
  golfers: Golfer[];
  courses: Course[];
  tees: Tee[];
  nines: CourseNine[];
  seedTeams: string[][] | null;
  onChanged: () => void;
  onTeesChanged: () => Promise<void>;
  onError: (m: string | null) => void;
}) {
  const day = ROUND_DAYS.find((d) => d.day === round.day_number)!;
  const courseTees = tees.filter((t) => t.course_id === round.course_id);
  const courseNines = nines.filter((n) => n.course_id === round.course_id);
  const groups = data.groups.filter((g) => g.round_id === round.id);

  async function update(patch: Partial<Round>) {
    onError(null);
    const { error } = await getSupabase().from("rounds").update(patch).eq("id", round.id);
    if (error) onError(error.message);
    onChanged();
  }

  async function addGroup() {
    onError(null);
    // New tee times default to 10 minutes after the latest one, so filling out a wave is quick.
    const last = groups.map((g) => g.tee_time).filter(Boolean).sort().at(-1);
    const { error } = await getSupabase()
      .from("groups")
      .insert({ round_id: round.id, name: `Group ${groups.length + 1}`, sort: groups.length, tee_time: last ? addMinutes(last, 10) : null });
    if (error) onError(error.message);
    onChanged();
  }

  return (
    <section className="space-y-3 rounded-xl border border-navy/10 bg-white p-4 shadow-sm">
      <div className="flex items-start justify-between">
        <div>
          <p className="text-xs font-semibold tracking-wider text-crimson uppercase">{day.label}</p>
          <p className="font-display text-2xl text-navy">{day.blurb}</p>
        </div>
        <button
          onClick={() => update({ locked: !round.locked, status: !round.locked ? "final" : round.status })}
          className={`flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-semibold ${round.locked ? "bg-crimson text-cream" : "border border-navy/20 text-navy"}`}
        >
          {round.locked ? <Lock className="size-3" /> : <Unlock className="size-3" />}
          {round.locked ? "Locked" : "Lock scores"}
        </button>
      </div>
      <div className="grid grid-cols-2 gap-2">
        <Field label="Course">
          <select
            className={inputCls}
            value={round.course_id ?? ""}
            onChange={(e) => update({ course_id: e.target.value || null, tee_id: null })}
          >
            <option value="">Choose…</option>
            {courses.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Tees">
          <select className={inputCls} value={round.tee_id ?? ""} onChange={(e) => update({ tee_id: e.target.value || null })}>
            <option value="">{courseTees.length ? "Choose…" : "Add tees in Courses"}</option>
            {courseTees.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Date">
          <input type="date" className={inputCls} value={round.play_date ?? ""} onChange={(e) => update({ play_date: e.target.value || null })} />
        </Field>
        <Field label="Status">
          <select className={inputCls} value={round.status} onChange={(e) => update({ status: e.target.value as Round["status"] })}>
            <option value="scheduled">Scheduled</option>
            <option value="live">Live</option>
            <option value="final">Final</option>
          </select>
        </Field>
      </div>

      {courseNines.length >= 2 && (
        <NinesPicker
          key={`${round.course_id}-${round.tee_id}`}
          nines={courseNines}
          current={courseTees.find((t) => t.id === round.tee_id)}
          onUse={async (front, back, tee) => {
            onError(null);
            const { data: row, error } = await getSupabase()
              .from("tees")
              .upsert(buildComboTee(front, back, tee), { onConflict: "course_id,name" })
              .select("id")
              .single();
            if (error || !row) return onError(error?.message ?? "Could not save tees");
            await onTeesChanged();
            await update({ tee_id: row.id });
          }}
        />
      )}

      {groups.map((g) => (
        <GroupEditor
          key={`${g.id}-${round.play_date ?? ""}`}
          round={round}
          group={g}
          data={data}
          golfers={golfers}
          courseTees={courseTees}
          seedTeams={round.format === "singles_rotation" ? seedTeams : null}
          onChanged={onChanged}
          onError={onError}
        />
      ))}
      <Button variant="ghost" className="w-full" onClick={addGroup}>
        <Plus className="size-4" /> Add tee time
      </Button>
      <p className="text-xs text-ink/60">Set times now and leave players blank. Everyone sees the times on the schedule, and you can fill in groups later.</p>
    </section>
  );
}

function GroupEditor({
  round,
  group,
  data,
  golfers,
  courseTees,
  seedTeams,
  onChanged,
  onError,
}: {
  round: Round;
  group: Group;
  data: Data;
  golfers: Golfer[];
  courseTees: Tee[];
  /** Sunday only: the teams that can fill each seed, from the standings. */
  seedTeams: string[][] | null;
  onChanged: () => void;
  onError: (m: string | null) => void;
}) {
  const current = data.players.filter((p) => p.group_id === group.id);
  const teamOf = useMemo(() => new Map(data.members.map((m) => [m.golfer_id, m.team_id])), [data.members]);
  const teamName = (id: string | undefined) => data.teams.find((t) => t.id === id)?.name ?? "";
  const rostered = golfers
    .filter((g) => teamOf.has(g.id))
    .sort((a, b) => teamName(teamOf.get(a.id)).localeCompare(teamName(teamOf.get(b.id))) || golferName(a).localeCompare(golferName(b)));
  // Golfers already placed in another group this round can't be picked again.
  const busyElsewhere = new Set(
    data.players.filter((p) => p.group_id !== group.id && data.groups.find((g) => g.id === p.group_id)?.round_id === round.id).map((p) => p.golfer_id),
  );

  const initialSlots = (): string[] => {
    if (round.format === "pairs_rotation") {
      const a = current.filter((p) => p.side === "A").map((p) => p.golfer_id);
      const b = current.filter((p) => p.side === "B").map((p) => p.golfer_id);
      return [a[0] ?? "", a[1] ?? "", b[0] ?? "", b[1] ?? ""];
    }
    if (round.format === "singles_rotation") {
      const sorted = [...current].sort((x, y) => (x.seed ?? 9) - (y.seed ?? 9)).map((p) => p.golfer_id);
      return [0, 1, 2, 3].map((i) => sorted[i] ?? "");
    }
    return [];
  };

  const [name, setName] = useState(group.name);
  // With a round date, the admin only picks a clock time; otherwise a full date + time.
  const [teeTime, setTeeTime] = useState(round.play_date ? toTimeInput(group.tee_time) : toLocalInput(group.tee_time));
  const [teeId, setTeeId] = useState(group.tee_id ?? "");
  const [teamId, setTeamId] = useState(current[0]?.team_id ?? "");
  const [slots, setSlots] = useState<string[]>(initialSlots);
  const [scorer, setScorer] = useState(group.scorer_id ?? "");
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  const groupMatches = data.matches.filter((m) => m.group_id === group.id).sort((a, b) => a.segment - b.segment);

  function playersToSave(): Omit<GroupPlayer, "group_id">[] | string {
    // Nothing picked yet: save just the tee time. Players can be added later.
    if (round.format === "team_scramble" ? !teamId : slots.every((s) => !s)) return [];
    if (round.format === "team_scramble") {
      return data.members.filter((m) => m.team_id === teamId).map((m) => ({ golfer_id: m.golfer_id, team_id: teamId, side: null, seed: null }));
    }
    if (slots.some((s) => !s)) return "Fill every spot, or clear them all to save just the tee time.";
    if (new Set(slots).size !== slots.length) return "Each golfer can only appear once.";
    const teams = slots.map((s) => teamOf.get(s)!);
    if (round.format === "pairs_rotation") {
      if (teams[0] !== teams[1] || teams[2] !== teams[3]) return "Each pair must be two teammates.";
      if (teams[0] === teams[2]) return "The two pairs must be from different teams.";
      return slots.map((g, i) => ({ golfer_id: g, team_id: teams[i], side: i < 2 ? "A" : "B", seed: null }));
    }
    if (new Set(teams).size !== 4) return "Heads up: Sunday groups are usually one golfer from each team.";
    return slots.map((g, i) => ({ golfer_id: g, team_id: teams[i], side: null, seed: i + 1 }));
  }

  function buildMatches(players: Omit<GroupPlayer, "group_id">[]): MiniMatch[] {
    if (round.format === "pairs_rotation") {
      const side = (s: string) => {
        const ps = players.filter((p) => p.side === s);
        return { teamId: ps[0].team_id, golferIds: ps.map((p) => p.golfer_id) };
      };
      return buildSaturdayMatches(round.id, group.id, side("A"), side("B"));
    }
    if (round.format === "singles_rotation") {
      return buildSundayMatches(
        round.id,
        group.id,
        players.map((p) => ({ golferId: p.golfer_id, teamId: p.team_id })),
      );
    }
    return [];
  }

  async function save(force = false) {
    setProblem(null);
    onError(null);
    const players = playersToSave();
    // The Sunday "one per team" check is a warning: tap save again to keep it.
    if (typeof players === "string" && !(force && players.startsWith("Heads up"))) return setProblem(players);
    const list =
      typeof players === "string"
        ? slots.map((g, i) => ({ golfer_id: g, team_id: teamOf.get(g)!, side: null, seed: i + 1 }))
        : players;

    setBusy(true);
    const supabase = getSupabase();
    const steps = [
      () =>
        supabase
          .from("groups")
          .update({
            name: name.trim() || group.name,
            tee_time: round.play_date ? (teeTime ? fromLocalInput(`${round.play_date}T${teeTime}`) : null) : fromLocalInput(teeTime),
            tee_id: teeId || null,
            scorer_id: list.length ? scorer || null : null,
          })
          .eq("id", group.id),
      () => supabase.from("group_players").delete().eq("group_id", group.id),
      () => (list.length ? supabase.from("group_players").insert(list.map((p) => ({ ...p, group_id: group.id }))) : Promise.resolve({ error: null })),
      () => supabase.from("matches").delete().eq("group_id", group.id),
      () => {
        const ms = buildMatches(list);
        return ms.length
          ? supabase.from("matches").insert(
              ms.map((m) => ({
                round_id: round.id,
                group_id: group.id,
                segment: m.segment,
                format: m.format,
                team_a_id: m.sideA.teamId,
                team_b_id: m.sideB.teamId,
                side_a: m.sideA.golferIds,
                side_b: m.sideB.golferIds,
              })),
            )
          : Promise.resolve({ error: null });
      },
    ];
    for (const step of steps) {
      const { error } = await step();
      if (error) {
        setBusy(false);
        onError(error.message);
        return onChanged();
      }
    }
    setBusy(false);
    onChanged();
  }

  async function remove() {
    const { error } = await getSupabase().from("groups").delete().eq("id", group.id);
    if (error) onError(error.message);
    onChanged();
  }

  const golferOption = (g: Golfer) => (
    <option key={g.id} value={g.id} disabled={busyElsewhere.has(g.id)}>
      {golferName(g)} · {teamName(teamOf.get(g.id))}
      {busyElsewhere.has(g.id) ? " (in another group)" : ""}
    </option>
  );
  const slotSelect = (i: number, label: string, allowedTeams?: string[]) => {
    // Sunday seeds only list golfers from the team(s) holding that spot in the standings.
    // A golfer already saved in the slot stays listed so the pick isn't silently lost.
    const options = allowedTeams
      ? rostered.filter((g) => allowedTeams.includes(teamOf.get(g.id)!) || g.id === slots[i])
      : rostered;
    return (
      <select
        key={i}
        aria-label={label}
        className={`${inputCls} text-sm`}
        value={slots[i]}
        onChange={(e) => setSlots((s) => s.map((v, j) => (j === i ? e.target.value : v)))}
      >
        <option value="">{label}</option>
        {options.map(golferOption)}
      </select>
    );
  };
  const seedLabel = (i: number) => {
    // Before any points are in, every team ties for every seed: keep the plain label.
    const teams = seedTeams?.[i] ?? [];
    const names = teams.length < data.teams.length ? teams.map((id) => teamName(id)).filter(Boolean) : [];
    return names.length ? `Seed ${i + 1} · ${names.join(" / ")}` : `Seed ${i + 1}`;
  };
  const pickedIds = round.format === "team_scramble" ? data.members.filter((m) => m.team_id === teamId).map((m) => m.golfer_id) : slots.filter(Boolean);

  return (
    <div className="space-y-2 rounded-lg bg-parchment/60 p-3">
      <div className="grid grid-cols-2 gap-2">
        <input className={`${inputCls} text-sm font-semibold`} value={name} onChange={(e) => setName(e.target.value)} aria-label="Group name" />
        <input
          type={round.play_date ? "time" : "datetime-local"}
          className={`${inputCls} text-sm`}
          value={teeTime}
          onChange={(e) => setTeeTime(e.target.value)}
          aria-label="Tee time"
        />
      </div>

      {round.format === "team_scramble" && (
        <select className={`${inputCls} text-sm`} value={teamId} onChange={(e) => setTeamId(e.target.value)} aria-label="Team">
          <option value="">Team…</option>
          {data.teams.map((t) => (
            <option key={t.id} value={t.id}>
              {t.name}
            </option>
          ))}
        </select>
      )}
      {round.format === "pairs_rotation" && (
        <div className="grid grid-cols-2 gap-2">
          <p className="col-span-2 text-[11px] font-semibold tracking-wider text-navy/70 uppercase">Pair A vs Pair B (same pairs all 18)</p>
          {slotSelect(0, "Pair A golfer 1")}
          {slotSelect(2, "Pair B golfer 1")}
          {slotSelect(1, "Pair A golfer 2")}
          {slotSelect(3, "Pair B golfer 2")}
        </div>
      )}
      {round.format === "singles_rotation" && (
        <div className="space-y-2">
          <p className="text-[11px] font-semibold tracking-wider text-navy/70 uppercase">
            Seeds by team standing (1 = leading team). Plays 1v4 &amp; 2v3, then 1v3 &amp; 2v4, then 1v2 &amp; 3v4
          </p>
          {[0, 1, 2, 3].map((i) => slotSelect(i, seedLabel(i), seedTeams?.[i]))}
        </div>
      )}

      <div className="grid grid-cols-2 gap-2">
        <select className={`${inputCls} text-sm`} value={teeId} onChange={(e) => setTeeId(e.target.value)} aria-label="Tees for this group">
          <option value="">Round&apos;s default tees</option>
          {courseTees.map((t) => (
            <option key={t.id} value={t.id}>
              {t.name}
            </option>
          ))}
        </select>
        <select className={`${inputCls} text-sm`} value={scorer} onChange={(e) => setScorer(e.target.value)} aria-label="Designated scorer">
          <option value="">Scorer: anyone</option>
          {golfers
            .filter((g) => pickedIds.includes(g.id))
            .map((g) => (
              <option key={g.id} value={g.id}>
                Scorer: {golferName(g)}
              </option>
            ))}
        </select>
      </div>

      {groupMatches.length > 0 && (
        <ul className="space-y-0.5 text-xs text-ink/70">
          {groupMatches.map((m) => (
            <li key={m.id}>
              Holes {(m.segment - 1) * 6 + 1}–{m.segment * 6} · {FORMAT_LABEL[m.format]}:{" "}
              {m.side_a.map((id) => golferName(golfers.find((g) => g.id === id)!)).join(" & ")} vs{" "}
              {m.side_b.map((id) => golferName(golfers.find((g) => g.id === id)!)).join(" & ")}
            </li>
          ))}
        </ul>
      )}

      {problem && (
        <p className="text-sm text-crimson">
          {problem}
          {problem.startsWith("Heads up") && (
            <button onClick={() => save(true)} className="ml-2 font-semibold underline">
              Save anyway
            </button>
          )}
        </p>
      )}
      <div className="flex items-center gap-2">
        <Button onClick={() => save()} busy={busy} className="flex-1">
          {pickedIds.length === 0 ? "Save tee time" : `Save group${round.format !== "team_scramble" ? " & build matches" : ""}`}
        </Button>
        <button onClick={remove} aria-label="Delete group" className="p-2 text-crimson">
          <Trash2 className="size-4" />
        </button>
      </div>
    </div>
  );
}

/** Multi-nine courses: the admin picks which two nines (and in what order) and the tee set on the day. */
function NinesPicker({
  nines,
  current,
  onUse,
}: {
  nines: CourseNine[];
  current: Tee | undefined;
  onUse: (front: CourseNine, back: CourseNine, tee: string) => Promise<void>;
}) {
  const teeNames = sharedTeeNames(nines);
  const initial = (() => {
    for (const f of nines)
      for (const b of nines)
        for (const t of teeNames) if (f.id !== b.id && current?.name === comboTeeName(f, b, t)) return { f: f.id, b: b.id, t };
    return { f: nines[0].id, b: nines[1].id, t: teeNames.includes("Back") ? "Back" : (teeNames[0] ?? "") };
  })();
  const [frontId, setFrontId] = useState(initial.f);
  const [backId, setBackId] = useState(initial.b);
  const [tee, setTee] = useState(initial.t);
  const [saving, setSaving] = useState(false);
  const front = nines.find((n) => n.id === frontId)!;
  const back = nines.find((n) => n.id === backId)!;
  const chosen = frontId !== backId && tee ? comboTeeName(front, back, tee) : null;
  const yards = chosen ? buildComboTee(front, back, tee).yardage?.reduce((s, y) => s + y, 0) : null;

  return (
    <div className="space-y-2 rounded-lg bg-parchment/60 p-3">
      <p className="text-xs font-semibold text-navy">Which nines today?</p>
      <div className="grid grid-cols-3 gap-2">
        <Field label="Front 9">
          <select className={`${inputCls} text-sm`} value={frontId} onChange={(e) => setFrontId(e.target.value)}>
            {nines.map((n) => (
              <option key={n.id} value={n.id}>
                {n.name}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Back 9">
          <select className={`${inputCls} text-sm`} value={backId} onChange={(e) => setBackId(e.target.value)}>
            {nines.map((n) => (
              <option key={n.id} value={n.id} disabled={n.id === frontId}>
                {n.name}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Tees">
          <select className={`${inputCls} text-sm`} value={tee} onChange={(e) => setTee(e.target.value)}>
            {teeNames.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>
        </Field>
      </div>
      {chosen && current?.name === chosen ? (
        <p className="text-xs text-ink/60">Playing {chosen}{yards ? ` (${yards.toLocaleString()} yds)` : ""}.</p>
      ) : (
        <Button
          className="w-full"
          disabled={!chosen || saving}
          onClick={async () => {
            setSaving(true);
            await onUse(front, back, tee);
            setSaving(false);
          }}
        >
          {chosen ? `Use ${chosen}${yards ? ` (${yards.toLocaleString()} yds)` : ""}` : "Pick two different nines"}
        </Button>
      )}
    </div>
  );
}
