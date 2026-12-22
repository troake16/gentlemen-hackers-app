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
import { GOLFER_COLUMNS, type Course, type Golfer, type Group, type GroupPlayer, type HoleScoreRow, type MatchRow, type Round, type Team, type TeamMember, type Tee, type Trip } from "@/lib/db";
import { demoTournament } from "@/lib/demo-tournament";
import { practiceKey } from "@/lib/practice";
import { onQueueChange, pendingScores, subjectKey } from "@/lib/score-queue";
import type { RealtimePostgresChangesPayload } from "@supabase/supabase-js";
import { getSupabase } from "@/lib/supabase/client";
import { onReconnect } from "@/lib/supabase/realtime";
import { SUPABASE_ENABLED } from "@/lib/supabase/env";

export const DEFAULT_PAR = [4, 4, 3, 5, 4, 4, 3, 4, 5, 4, 4, 3, 5, 4, 4, 3, 4, 5];

export interface Tournament {
  trip: Trip;
  teams: Team[];
  members: TeamMember[];
  golfers: Golfer[];
  rounds: Round[];
  tees: Tee[];
  courses: Course[];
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

/** Every score in this round is in (all teams' 18 on Friday, every match on Saturday and Sunday). */
export function roundComplete(board: LiveBoard, round: Round): boolean {
  if (round.format === "team_scramble") return !!board.friday?.final;
  const day = round.format === "pairs_rotation" ? "saturday" : "sunday";
  const matches = board.matches.filter((m) => m.day === day);
  return matches.length > 0 && matches.every((m) => m.result.state === "final");
}

/** The whole weekend is played and the winner is settled, tie-breakers included. */
export function tripDecided(board: LiveBoard): boolean {
  return board.scenarios.some((s) => s.kind === "champion" || s.kind === "tiebreak") && board.matches.every((m) => m.result.state === "final");
}

const SNAPSHOT_KEY = "ghgc-tournament-snapshot";

function readSnapshot(): { t: Tournament; at: number } | null {
  try {
    const raw = localStorage.getItem(practiceKey(SNAPSHOT_KEY));
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

/** Scores still waiting for signal on this phone, laid over what the server has. */
export function withPending(t: Tournament): Tournament {
  const queued = pendingScores().filter((r) => t.rounds.some((x) => x.id === r.round_id));
  if (!queued.length) return t;
  const keys = new Set(queued.map(subjectKey));
  return {
    ...t,
    scores: [
      ...t.scores.filter((s) => !keys.has(subjectKey(s))),
      ...queued.map((r) => ({ ...r, id: `local-${subjectKey(r)}`, updated_at: new Date().toISOString() })),
    ],
  };
}

/** Load the active trip's tournament from the server. Null if there is no active trip; throws without signal. */
export async function fetchTournament(): Promise<Tournament | null> {
  const supabase = getSupabase();
  const { data: trip, error } = await supabase.from("trips").select("*").eq("is_active", true).maybeSingle();
  if (error) throw error;
  if (!trip) return null;
  const { data: rounds, error: roundsError } = await supabase.from("rounds").select("*").eq("trip_id", trip.id).order("day_number");
  if (roundsError) throw roundsError;
  const roundIds = ((rounds as Round[]) ?? []).map((r) => r.id);
  const [teams, members, golfers, tees, courses, groups, matches, scores] = await Promise.all([
    supabase.from("teams").select("*").eq("trip_id", trip.id).order("name"),
    supabase.from("team_members").select("*").eq("trip_id", trip.id),
    supabase.from("golfers").select(GOLFER_COLUMNS),
    supabase.from("tees").select("*"),
    supabase.from("courses").select("*"),
    supabase.from("groups").select("*").in("round_id", roundIds).order("tee_time"),
    supabase.from("matches").select("*").in("round_id", roundIds),
    supabase.from("hole_scores").select("*").in("round_id", roundIds),
  ]);
  const failed = [teams, members, golfers, tees, courses, groups, matches, scores].find((r) => r.error);
  if (failed) throw failed.error;
  const groupIds = ((groups.data as Group[]) ?? []).map((g) => g.id);
  const { data: players, error: playersError } = await supabase.from("group_players").select("*").in("group_id", groupIds);
  if (playersError) throw playersError;
  return {
    trip: trip as Trip,
    rounds: (rounds as Round[]) ?? [],
    teams: (teams.data as Team[]) ?? [],
    members: (members.data as TeamMember[]) ?? [],
    golfers: (golfers.data as Golfer[]) ?? [],
    tees: (tees.data as Tee[]) ?? [],
    courses: (courses.data as Course[]) ?? [],
    groups: (groups.data as Group[]) ?? [],
    matches: (matches.data as MatchRow[]) ?? [],
    scores: (scores.data as HoleScoreRow[]) ?? [],
    players: (players as GroupPlayer[]) ?? [],
  };
}

/**
 * Loads the active trip's tournament and keeps scores live via Supabase Realtime.
 * `undefined` while loading, `null` if there is no active trip.
 * With no signal it keeps showing the last copy this phone saw (`offlineSince` says from when).
 */
export function useTournament() {
  const [t, setT] = useState<Tournament | null | undefined>(undefined);
  const [offlineSince, setOfflineSince] = useState<number | null>(null);

  const loadAll = useCallback(async () => {
    try {
      const next = await fetchTournament();
      if (!next) {
        localStorage.removeItem(practiceKey(SNAPSHOT_KEY));
        setOfflineSince(null);
        return setT(null);
      }
      try {
        localStorage.setItem(practiceKey(SNAPSHOT_KEY), JSON.stringify({ t: next, at: Date.now() }));
      } catch {
        // Storage full or blocked: the live copy still works.
      }
      setOfflineSince(null);
      setT(withPending(next));
    } catch {
      // No signal (or a hiccup): keep what's on screen, or fall back to the last saved copy.
      const snap = readSnapshot();
      setT((prev) => prev ?? (snap ? withPending(snap.t) : prev));
      setOfflineSince((prev) => prev ?? snap?.at ?? Date.now());
    }
  }, []);

  useEffect(() => {
    if (!SUPABASE_ENABLED) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- local demo data
      setT(withPending(demoTournament()));
      return;
    }
    // Show the last copy instantly, then refresh it.
    const snap = readSnapshot();
    if (snap) setT(withPending(snap.t));
    loadAll();
    const supabase = getSupabase();
    const channel = supabase
      .channel("live-scores")
      .on("postgres_changes", { event: "*", schema: "public", table: "hole_scores" }, (payload: RealtimePostgresChangesPayload<HoleScoreRow>) => {
        setT((prev) => {
          if (!prev) return prev;
          const row = (payload.eventType === "DELETE" ? payload.old : payload.new) as HoleScoreRow;
          // Drop the old copy, including an optimistic local one for the same hole/player.
          const rest = prev.scores.filter((s) => s.id !== row.id && (payload.eventType === "DELETE" || subjectKey(s) !== subjectKey(row)));
          return { ...prev, scores: payload.eventType === "DELETE" ? rest : [...rest, row] };
        });
      })
      .on("postgres_changes", { event: "*", schema: "public", table: "matches" }, () => loadAll())
      .on("postgres_changes", { event: "*", schema: "public", table: "rounds" }, () => loadAll())
      .subscribe(onReconnect(loadAll));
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

  // When queued scores go out (or are dropped), refresh so the screen matches the server.
  useEffect(() => onQueueChange(() => setT((prev) => (prev ? withPending(prev) : prev))), []);

  const board = useMemo(() => (t ? computeBoard(t) : null), [t]);
  return { t, board, reload: loadAll, setT, offlineSince };
}
