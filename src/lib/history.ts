"use client";

import { useEffect, useState } from "react";
import { GOLFER_COLUMNS, type Award, type Golfer, type Group, type HoleScoreRow, type MatchRow, type Round, type Team, type TeamMember, type Trip } from "@/lib/db";
import { scoreBook, toMiniMatch } from "@/lib/live";
import { resolveSideCards, scoreMiniMatch } from "@/lib/scoring";
import { getSupabase } from "@/lib/supabase/client";
import { SUPABASE_ENABLED } from "@/lib/supabase/env";

export interface HistoricResult {
  id: string;
  trip_id: string;
  kind: string;
  golfer_id: string | null;
  opponent_id: string | null;
  team_name: string | null;
  value: number | null;
  outcome: string | null;
  label: string | null;
  details: Record<string, number | string>;
}

export interface ClubData {
  golfers: Golfer[];
  trips: Trip[];
  teams: Team[];
  members: TeamMember[];
  awards: Award[];
  historic: HistoricResult[];
  rounds: Round[];
  groups: Group[];
  matches: MatchRow[];
  scores: HoleScoreRow[];
  /** Course names, to place app rounds on a course. */
  courses?: { id: string; name: string }[];
}

export interface Rec {
  w: number;
  l: number;
  h: number;
}
const rec = (): Rec => ({ w: 0, l: 0, h: 0 });
export const recText = (r: Rec) => `${r.w}-${r.l}-${r.h}`;
export const recPoints = (r: Rec) => r.w + r.h / 2;

export interface Trophy {
  year: number;
  /** "captain" = captained the winning team that year. */
  kind: Award["kind"] | "captain";
  note?: string | null;
}

export interface GolferHistory {
  trophies: Trophy[];
  career: Rec;
  /** Sunday singles head-to-head by opponent id. */
  h2h: Map<string, Rec>;
  /** Saturday 2v2 record against each opponent (one per 6-hole match they were on the other side of). */
  h2hPairs: Map<string, Rec>;
  years: { year: number; team: Team | undefined }[];
}

/**
 * App matches that count toward history: only rounds the admin has finalized (locked).
 * Scores entered for a round still in progress, or test scores ahead of a trip, stay out of records.
 */
function finishedMatches(d: ClubData) {
  const done = new Set(d.rounds.filter((r) => r.locked || r.status === "final").map((r) => r.id));
  return d.matches.filter((m) => done.has(m.round_id));
}

/** Finished 6-hole matches played in the app (finalized rounds only), with who won. */
export function appMatchResults(d: ClubData) {
  const out: { tripId: string; courseId: string | null; segment: number; sideA: string[]; sideB: string[]; outcome: "A" | "B" | "H" }[] = [];
  const byGroup = new Map<string, HoleScoreRow[]>();
  for (const s of d.scores) byGroup.set(s.group_id, [...(byGroup.get(s.group_id) ?? []), s]);
  for (const m of finishedMatches(d)) {
    const mm = toMiniMatch(m);
    const r = scoreMiniMatch(mm, resolveSideCards(mm, scoreBook(byGroup.get(m.group_id) ?? [])));
    if (r.state !== "final") continue;
    const round = d.rounds.find((x) => x.id === m.round_id);
    out.push({ tripId: round?.trip_id ?? "", courseId: round?.course_id ?? null, segment: m.segment, sideA: m.side_a, sideB: m.side_b, outcome: r.margin > 0 ? "A" : r.margin < 0 ? "B" : "H" });
  }
  return out;
}

/** Final results from matches played in the app (1v1 and 2v2), one row per opponent pairing. */
function singlesResults(d: ClubData) {
  const out: { a: string; b: string; outcome: "A" | "B" | "H"; singles: boolean }[] = [];
  for (const m of appMatchResults(d)) {
    const singles = m.sideA.length === 1 && m.sideB.length === 1;
    for (const a of m.sideA) for (const b of m.sideB) out.push({ a, b, outcome: m.outcome, singles });
  }
  return out;
}

export function golferHistory(d: ClubData, golferId: string): GolferHistory {
  const trophies: Trophy[] = d.awards.filter((a) => a.golfer_id === golferId).map((a) => ({ year: a.year, kind: a.kind, note: a.note }));
  for (const t of d.trips) {
    const team = d.teams.find((x) => x.trip_id === t.id && d.members.some((m) => m.team_id === x.id && m.golfer_id === golferId));
    if (t.champion_team_name && team?.name === t.champion_team_name && !trophies.some((x) => x.year === t.year && x.kind === "champion")) {
      trophies.push({ year: t.year, kind: "champion" });
    }
    if (t.champion_team_name && team?.name === t.champion_team_name && team.captain_id === golferId) {
      trophies.push({ year: t.year, kind: "captain" });
    }
    if (t.mvp_golfer_id === golferId && !trophies.some((x) => x.year === t.year && x.kind === "mvp")) trophies.push({ year: t.year, kind: "mvp" });
  }
  trophies.sort((a, b) => a.year - b.year);

  const career = rec();
  const h2h = new Map<string, Rec>();
  const h2hPairs = new Map<string, Rec>();
  const bump = (m: Map<string, Rec>, opp: string, res: keyof Rec) => {
    const x = m.get(opp) ?? rec();
    x[res]++;
    m.set(opp, x);
  };
  const countedTrips = new Set<string>();
  for (const r of singlesResults(d)) {
    const mine = r.a === golferId ? "A" : r.b === golferId ? "B" : null;
    if (!mine) continue;
    const opp = mine === "A" ? r.b : r.a;
    const res = r.outcome === "H" ? "h" : r.outcome === mine ? "w" : "l";
    bump(r.singles ? h2h : h2hPairs, opp, res);
  }
  // Career record: app matches (each match once, even for pairs) + imported weekend records.
  for (const m of appMatchResults(d)) {
    const side = m.sideA.includes(golferId) ? "A" : m.sideB.includes(golferId) ? "B" : null;
    if (!side) continue;
    countedTrips.add(m.tripId);
    if (m.outcome === "H") career.h++;
    else if (m.outcome === side) career.w++;
    else career.l++;
  }
  for (const h of d.historic) {
    if (h.golfer_id === golferId && h.kind === "player_weekend" && !countedTrips.has(h.trip_id)) {
      career.w += Number(h.details.wins ?? 0);
      career.l += Number(h.details.losses ?? 0);
      career.h += Number(h.details.halves ?? 0);
    }
    if (h.kind === "match" && (h.golfer_id === golferId || h.opponent_id === golferId) && h.outcome) {
      const opp = h.golfer_id === golferId ? h.opponent_id! : h.golfer_id!;
      const flip = h.golfer_id !== golferId;
      const res = h.outcome === "H" ? "h" : (h.outcome === "W") !== flip ? "w" : "l";
      bump(h2h, opp, res);
    }
    if (h.kind === "pairs_match" && h.outcome) {
      const sideA = [h.golfer_id, h.details.partner_id as string | undefined];
      const sideB = [h.opponent_id, h.details.opponent_partner_id as string | undefined];
      const onA = sideA.includes(golferId);
      if (!onA && !sideB.includes(golferId)) continue;
      const res = h.outcome === "H" ? "h" : (h.outcome === "W") === onA ? "w" : "l";
      for (const opp of onA ? sideB : sideA) if (opp) bump(h2hPairs, opp, res);
    }
  }

  const years = d.trips
    .map((t) => ({
      year: t.year,
      team: d.teams.find((x) => x.trip_id === t.id && d.members.some((m) => m.team_id === x.id && m.golfer_id === golferId)),
    }))
    .filter((y) => y.team)
    .sort((a, b) => b.year - a.year);

  return { trophies, career, h2h, h2hPairs, years };
}

export function useClubData() {
  const [d, setD] = useState<ClubData | undefined>(undefined);
  useEffect(() => {
    if (!SUPABASE_ENABLED) return;
    const s = getSupabase();
    (async () => {
      const [golfers, trips, teams, members, awards, historic, rounds, groups, matches, scores, courses] = await Promise.all([
        s.from("golfers").select(GOLFER_COLUMNS).order("last_name"),
        s.from("trips").select("*").order("year", { ascending: false }),
        s.from("teams").select("*"),
        s.from("team_members").select("*"),
        s.from("awards").select("*"),
        s.from("historic_results").select("*"),
        s.from("rounds").select("*"),
        s.from("groups").select("*"),
        s.from("matches").select("*"),
        s.from("hole_scores").select("*"),
        s.from("courses").select("id, name"),
      ]);
      setD({
        golfers: (golfers.data as Golfer[]) ?? [],
        trips: (trips.data as Trip[]) ?? [],
        teams: (teams.data as Team[]) ?? [],
        members: (members.data as TeamMember[]) ?? [],
        awards: (awards.data as Award[]) ?? [],
        historic: (historic.data as HistoricResult[]) ?? [],
        rounds: (rounds.data as Round[]) ?? [],
        groups: (groups.data as Group[]) ?? [],
        matches: (matches.data as MatchRow[]) ?? [],
        scores: (scores.data as HoleScoreRow[]) ?? [],
        courses: courses.data ?? [],
      });
    })();
  }, []);
  return d;
}
