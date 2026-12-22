"use client";

import { useMemo, useState } from "react";
import { Trash2 } from "lucide-react";
import { Button, inputCls } from "@/components/admin/ui";
import { type Golfer, golferName, type Group, type GroupPlayer, type Round, type Tee } from "@/lib/db";
import { fromLocalInput, toLocalInput } from "@/lib/format";
import { buildSaturdayMatches, buildSundayMatches, FORMAT_LABEL, type MiniMatch } from "@/lib/scoring";
import { getSupabase } from "@/lib/supabase/client";
import type { Data } from "./data";

/** "HH:MM" on the device's clock for a stored tee time. */
const toTimeInput = (iso: string | null) => toLocalInput(iso).slice(11, 16);

export function GroupEditor({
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
