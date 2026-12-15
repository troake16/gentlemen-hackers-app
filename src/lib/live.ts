"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  computeGolferStandings,
  computeScenarios,
  computeStandings,
  emptyCard,
  resolveSideCards,
  scoreMiniMatch,
  scoreScramble,
  type MiniMatch,
  type ScoreBook,
  type ScoredMatch,
  type ScrambleResult,
  type Segment,
  type TeamScenario,
  unscheduledMatches,
} from "@/lib/scoring";
import type { Golfer, Group, GroupPlayer, HoleScoreRow, MatchRow, Round, Team, TeamMember, Tee, Trip } from "@/lib/db";
import type { RealtimePostgresChangesPayload } from "@supabase/supabase-js";
import { getSupabase } from "@/lib/supabase/client";
import { SUPABASE_ENABLED } from "@/lib/supabase/env";

export const DEFAULT_PAR = [4, 4, 3, 5, 4, 4, 3, 4, 5, 4, 4, 3, 5, 4, 4, 3, 4, 5];

export interface Tournament {
  trip: Trip;
  teams: Team[];
  members: TeamMember[];
  golfers: Golfer[];
  rounds: Round[];
  tees: Tee[];
  groups: Group[];
  players: GroupPlayer[];
  matches: MatchRow[];
  scores: HoleScoreRow[];
}

export function toMiniMatch(m: MatchRow): MiniMatch {
  return {
    id: m.id,
    roundId: m.round_id,
    segment: m.segment as Segment,
    format: m.format,
    sideA: { teamId: m.team_a_id, golferIds: m.side_a },
    sideB: { teamId: m.team_b_id, golferIds: m.side_b },
  };
}

/** Par for a group: its own tees if set, else the round's tees, else a generic par 72. */
export function parFor(t: Tournament, round: Round, group?: Group): number[] {
  const teeId = group?.tee_id ?? round.tee_id;
  return t.tees.find((x) => x.id === teeId)?.par ?? DEFAULT_PAR;
}

/** Build a score book for one group's rows. */
export function scoreBook(rows: HoleScoreRow[]): ScoreBook {
  const book: ScoreBook = { golfer: {}, team: {} };
  for (const r of rows) {
    const bucket = r.golfer_id ? book.golfer : book.team;
    const key = (r.golfer_id ?? r.side_key)!;
    bucket[key] ??= emptyCard();
    bucket[key][r.hole - 1] = r.strokes;
  }
  return book;
}

export interface LiveBoard {
  friday: ScrambleResult | null;
  /** Per Friday group: team id and holes played, for "thru N". */
  matches: (ScoredMatch & { groupId: string })[];
  standings: ReturnType<typeof computeStandings>;
  /** "What it takes" per team, once Friday is final. */
  scenarios: TeamScenario[];
  golferStandings: ReturnType<typeof computeGolferStandings>;
}

export function computeBoard(t: Tournament): LiveBoard {
  const byGroup = new Map<string, HoleScoreRow[]>();
  for (const s of t.scores) byGroup.set(s.group_id, [...(byGroup.get(s.group_id) ?? []), s]);

  let friday: ScrambleResult | null = null;
  const fri = t.rounds.find((r) => r.format === "team_scramble");
  if (fri) {
    const groups = t.groups.filter((g) => g.round_id === fri.id);
    const entries = groups.flatMap((g) => {
      const teamId = t.players.find((p) => p.group_id === g.id)?.team_id;
      if (!teamId) return [];
      return [{ teamId, card: scoreBook(byGroup.get(g.id) ?? []).team[teamId] ?? emptyCard() }];
    });
    if (entries.length) friday = scoreScramble(entries, parFor(t, fri, groups[0]));
  }

  const matches = t.matches.map((row) => {
    const round = t.rounds.find((r) => r.id === row.round_id)!;
    const match = toMiniMatch(row);
    const result = scoreMiniMatch(match, resolveSideCards(match, scoreBook(byGroup.get(row.group_id) ?? [])));
    return { day: round.format === "pairs_rotation" ? ("saturday" as const) : ("sunday" as const), match, result, groupId: row.group_id };
  });

  const standings = computeStandings(t.teams.map((x) => x.id), friday, matches);
  const rosterSizes = Object.fromEntries(t.teams.map((x) => [x.id, t.members.filter((m) => m.team_id === x.id).length]));

  return {
    friday,
    matches,
    standings,
    scenarios: computeScenarios(standings, matches, friday?.final ?? false, unscheduledMatches(rosterSizes, matches)),
    golferStandings: computeGolferStandings(matches),
  };
}

/**
 * Loads the active trip's tournament and keeps scores live via Supabase Realtime.
 * `undefined` while loading, `null` if there is no active trip.
 */
export function useTournament() {
  const [t, setT] = useState<Tournament | null | undefined>(undefined);

  const loadAll = useCallback(async () => {
    const supabase = getSupabase();
    const { data: trip } = await supabase.from("trips").select("*").eq("is_active", true).maybeSingle();
    if (!trip) return setT(null);
    const { data: rounds } = await supabase.from("rounds").select("*").eq("trip_id", trip.id).order("day_number");
    const roundIds = ((rounds as Round[]) ?? []).map((r) => r.id);
    const [teams, members, golfers, tees, groups, matches, scores] = await Promise.all([
      supabase.from("teams").select("*").eq("trip_id", trip.id).order("name"),
      supabase.from("team_members").select("*").eq("trip_id", trip.id),
      supabase.from("golfers").select("*"),
      supabase.from("tees").select("*"),
      supabase.from("groups").select("*").in("round_id", roundIds).order("tee_time"),
      supabase.from("matches").select("*").in("round_id", roundIds),
      supabase.from("hole_scores").select("*").in("round_id", roundIds),
    ]);
    const groupIds = ((groups.data as Group[]) ?? []).map((g) => g.id);
    const { data: players } = await supabase.from("group_players").select("*").in("group_id", groupIds);
    setT({
      trip: trip as Trip,
      rounds: (rounds as Round[]) ?? [],
      teams: (teams.data as Team[]) ?? [],
      members: (members.data as TeamMember[]) ?? [],
      golfers: (golfers.data as Golfer[]) ?? [],
      tees: (tees.data as Tee[]) ?? [],
      groups: (groups.data as Group[]) ?? [],
      matches: (matches.data as MatchRow[]) ?? [],
      scores: (scores.data as HoleScoreRow[]) ?? [],
      players: (players as GroupPlayer[]) ?? [],
    });
  }, []);

  useEffect(() => {
    if (!SUPABASE_ENABLED) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- initial fetch
    loadAll();
    const supabase = getSupabase();
    const channel = supabase
      .channel("live-scores")
      .on("postgres_changes", { event: "*", schema: "public", table: "hole_scores" }, (payload: RealtimePostgresChangesPayload<HoleScoreRow>) => {
        setT((prev) => {
          if (!prev) return prev;
          const row = (payload.eventType === "DELETE" ? payload.old : payload.new) as HoleScoreRow;
          const subject = (r: HoleScoreRow) => `${r.group_id}|${r.hole}|${r.golfer_id ?? r.side_key}`;
          // Drop the old copy, including an optimistic local one for the same hole/player.
          const rest = prev.scores.filter((s) => s.id !== row.id && (payload.eventType === "DELETE" || subject(s) !== subject(row)));
          return { ...prev, scores: payload.eventType === "DELETE" ? rest : [...rest, row] };
        });
      })
      .on("postgres_changes", { event: "*", schema: "public", table: "matches" }, () => loadAll())
      .on("postgres_changes", { event: "*", schema: "public", table: "rounds" }, () => loadAll())
      .subscribe();
    // Catch up after the phone wakes or regains signal.
    const refresh = () => document.visibilityState === "visible" && loadAll();
    document.addEventListener("visibilitychange", refresh);
    window.addEventListener("online", loadAll);
    return () => {
      supabase.removeChannel(channel);
      document.removeEventListener("visibilitychange", refresh);
      window.removeEventListener("online", loadAll);
    };
  }, [loadAll]);

  const board = useMemo(() => (t ? computeBoard(t) : null), [t]);
  return { t, board, reload: loadAll, setT };
}
