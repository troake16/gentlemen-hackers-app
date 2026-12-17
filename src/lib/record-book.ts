import { appMatchResults, golferHistory, type ClubData, type Rec } from "@/lib/history";

/** Minimum 6-hole matches for Best Win %: two full weekends. */
export const WIN_PCT_MIN_MATCHES = 12;
/** Minimum matches together for Best Partnership: two full Saturdays. */
export const PARTNERSHIP_MIN_MATCHES = 6;
/** Points that make a perfect weekend: 6-0 in matches plus a Friday scramble win (4). */
export const PERFECT_WEEKEND_POINTS = 10;

const games = (r: Rec) => r.w + r.l + r.h;
/** Win % with a half counting as half a win. */
export const winPct = (r: Rec) => (games(r) ? (r.w + r.h / 2) / games(r) : 0);

/** The first `n` entries of an already sorted list, plus anything tied with the last of them. */
export function topWithTies<T>(sorted: T[], n: number, same: (a: T, b: T) => boolean): T[] {
  if (sorted.length <= n) return sorted;
  const out = sorted.slice(0, n);
  for (let i = n; i < sorted.length && same(sorted[i], out[n - 1]); i++) out.push(sorted[i]);
  return out;
}

const yearOf = (d: ClubData, tripId: string) => d.trips.find((t) => t.id === tripId)?.year ?? 0;
const num = (v: unknown) => Number(v ?? 0);

export interface WeekendEntry {
  golferId: string;
  year: number;
  points: number;
  rec: Rec;
}

/** Perfect Weekend Club: 10-point weekends. Near misses: a clean 6-0 (or better) sweep short of 10 points. */
export function perfectWeekends(d: ClubData) {
  const all: WeekendEntry[] = d.historic
    .filter((h) => h.kind === "player_weekend" && h.golfer_id)
    .map((h) => ({
      golferId: h.golfer_id!,
      year: yearOf(d, h.trip_id),
      points: num(h.value),
      rec: { w: num(h.details.wins), l: num(h.details.losses), h: num(h.details.halves) },
    }));
  const byPoints = (a: WeekendEntry, b: WeekendEntry) => b.points - a.points || a.year - b.year;
  const perfect = all.filter((e) => e.points >= PERFECT_WEEKEND_POINTS).sort(byPoints);
  const nearMisses = all.filter((e) => e.points < PERFECT_WEEKEND_POINTS && e.rec.w >= 6 && e.rec.l === 0 && e.rec.h === 0).sort(byPoints);
  return { perfect, nearMisses };
}

export interface ScrambleEntry {
  teamName: string;
  year: number;
  toPar: number;
  course: string | null;
  roster: string[];
}

/** Best Friday scramble rounds by score to par, top 3 plus ties. */
export function bestScrambles(d: ClubData, n = 3): ScrambleEntry[] {
  const rows = d.historic
    .filter((h) => h.kind === "friday_scramble" && h.team_name && h.details.to_par !== undefined)
    .map((h) => {
      const team = d.teams.find((t) => t.trip_id === h.trip_id && t.name === h.team_name);
      return {
        teamName: h.team_name!,
        year: yearOf(d, h.trip_id),
        toPar: num(h.details.to_par),
        course: (h.details.course as string | undefined) ?? null,
        roster: team ? d.members.filter((m) => m.team_id === team.id).map((m) => m.golfer_id) : [],
      };
    })
    .sort((a, b) => a.toPar - b.toPar || b.year - a.year);
  return topWithTies(rows, n, (a, b) => a.toPar === b.toPar);
}

export interface CareerEntry {
  golferId: string;
  rec: Rec;
}

/** Every golfer's career match record, the same count their profile shows. */
export function careerRecords(d: ClubData): CareerEntry[] {
  return d.golfers.map((g) => ({ golferId: g.id, rec: golferHistory(d, g.id).career })).filter((e) => games(e.rec) > 0);
}

export function careerWins(d: ClubData, n = 3) {
  const sorted = careerRecords(d).sort((a, b) => b.rec.w - a.rec.w || winPct(b.rec) - winPct(a.rec));
  return topWithTies(sorted, n, (a, b) => a.rec.w === b.rec.w);
}

export function bestWinPct(d: ClubData, n = 3) {
  const sorted = careerRecords(d)
    .filter((e) => games(e.rec) >= WIN_PCT_MIN_MATCHES)
    .sort((a, b) => winPct(b.rec) - winPct(a.rec) || games(b.rec) - games(a.rec));
  return topWithTies(sorted, n, (a, b) => winPct(a.rec) === winPct(b.rec));
}

export interface PartnershipEntry {
  pair: [string, string];
  rec: Rec;
  years: number[];
}

/** Two-man partnerships in Saturday 2v2 matches (imported history plus finalized app rounds). */
export function partnerships(d: ClubData): PartnershipEntry[] {
  const map = new Map<string, PartnershipEntry>();
  const add = (a: string | undefined | null, b: string | undefined | null, res: keyof Rec, year: number) => {
    if (!a || !b || a === b) return;
    const pair: [string, string] = a < b ? [a, b] : [b, a];
    const key = pair.join("|");
    const e = map.get(key) ?? { pair, rec: { w: 0, l: 0, h: 0 }, years: [] };
    e.rec[res]++;
    if (!e.years.includes(year)) e.years.push(year);
    map.set(key, e);
  };
  for (const h of d.historic) {
    if (h.kind !== "pairs_match" || !h.outcome) continue;
    const year = yearOf(d, h.trip_id);
    const a: keyof Rec = h.outcome === "H" ? "h" : h.outcome === "W" ? "w" : "l";
    const b: keyof Rec = a === "h" ? "h" : a === "w" ? "l" : "w";
    add(h.golfer_id, h.details.partner_id as string | undefined, a, year);
    add(h.opponent_id, h.details.opponent_partner_id as string | undefined, b, year);
  }
  for (const m of appMatchResults(d)) {
    if (m.sideA.length !== 2 || m.sideB.length !== 2) continue;
    const year = yearOf(d, m.tripId);
    const a: keyof Rec = m.outcome === "H" ? "h" : m.outcome === "A" ? "w" : "l";
    const b: keyof Rec = a === "h" ? "h" : a === "w" ? "l" : "w";
    add(m.sideA[0], m.sideA[1], a, year);
    add(m.sideB[0], m.sideB[1], b, year);
  }
  for (const e of map.values()) e.years.sort((x, y) => x - y);
  return [...map.values()];
}

export function bestPartnerships(d: ClubData, n = 3) {
  const sorted = partnerships(d)
    .filter((e) => games(e.rec) >= PARTNERSHIP_MIN_MATCHES)
    .sort((a, b) => winPct(b.rec) - winPct(a.rec) || games(b.rec) - games(a.rec));
  return topWithTies(sorted, n, (a, b) => winPct(a.rec) === winPct(b.rec));
}

/** Hole-in-One Club: every ace on record, oldest first. */
export function aces(d: ClubData) {
  return d.awards.filter((a) => a.kind === "hole_in_one").sort((a, b) => a.year - b.year);
}

export interface TitleEntry {
  golferId: string;
  years: number[];
}

/** Championships per golfer: years they were on the winning team (same count as their profile). */
export function mostTitles(d: ClubData, n = 3): TitleEntry[] {
  const sorted = d.golfers
    .map((g) => ({
      golferId: g.id,
      years: golferHistory(d, g.id)
        .trophies.filter((t) => t.kind === "champion")
        .map((t) => t.year),
    }))
    .filter((e) => e.years.length > 0)
    .sort((a, b) => b.years.length - a.years.length || a.years[0] - b.years[0]);
  return topWithTies(sorted, n, (a, b) => a.years.length === b.years.length);
}
