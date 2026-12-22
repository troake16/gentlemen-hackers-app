import { FOUNDING_YEAR } from "@/lib/founding";
import { appMatchResults, type ClubData, type Rec } from "@/lib/history";
import { winPct } from "@/lib/record-book";

/** Minimum 6-hole matches at one course before it counts as someone's course (or their nightmare). */
export const COURSE_MIN_MATCHES = 6;

const games = (r: Rec) => r.w + r.l + r.h;

/** "GlenRiddle Golf Club - Man O'War" → "Man O'War", "Bay Club - East" → "Bay Club East". */
export function courseShortName(name: string): string {
  const [club, layout] = name.split(" - ").map((s) => s.trim());
  if (layout && club !== "Bay Club") return layout;
  return [club, layout].filter(Boolean).join(" ").replace(/ (Golf|Country) (Club|Course)\b/, "");
}

export interface CourseRecord {
  golferId: string;
  /** Full course name, as stored. */
  course: string;
  rec: Rec;
  /** Years with match results there, oldest first. */
  years: number[];
  /** Record on holes 1-6, 7-12 and 13-18 (6-hole matches only). */
  segments: [Rec, Rec, Rec];
}

const empty = (): Rec => ({ w: 0, l: 0, h: 0 });

/**
 * Every golfer's 6-hole match record at each course. Past matches carry a weekday, which the
 * trip's 'course' rows turn into a course; app matches use their round's course. Same matches as
 * the career record, so a golfer's courses always add up to it.
 */
export function courseRecords(d: ClubData): CourseRecord[] {
  const year = new Map(d.trips.map((t) => [t.id, t.year]));
  const played = new Map(d.historic.filter((h) => h.kind === "course").map((h) => [`${h.trip_id}|${h.label}`, String(h.details.course)]));
  const map = new Map<string, CourseRecord>();
  const add = (golferId: string | null | undefined, course: string, res: keyof Rec, y: number, segment: number) => {
    if (!golferId) return;
    const key = `${golferId}|${course}`;
    const e = map.get(key) ?? { golferId, course, rec: empty(), years: [], segments: [empty(), empty(), empty()] };
    e.rec[res]++;
    if (e.segments[segment - 1]) e.segments[segment - 1][res]++;
    if (!e.years.includes(y)) e.years.push(y);
    map.set(key, e);
  };
  const flip = { w: "l", l: "w", h: "h" } as const;

  for (const h of d.historic) {
    if ((h.kind !== "match" && h.kind !== "pairs_match") || !h.outcome) continue;
    const course = played.get(`${h.trip_id}|${h.details.day}`);
    if (!course) continue;
    const y = year.get(h.trip_id) ?? 0;
    const res = h.outcome === "H" ? "h" : h.outcome === "W" ? "w" : "l";
    const segment = Number(h.details.segment ?? 0);
    for (const id of [h.golfer_id, h.details.partner_id as string | undefined]) add(id, course, res, y, segment);
    for (const id of [h.opponent_id, h.details.opponent_partner_id as string | undefined]) add(id, course, flip[res], y, segment);
  }
  for (const m of appMatchResults(d)) {
    const course = d.courses?.find((c) => c.id === m.courseId)?.name;
    if (!course) continue;
    const y = year.get(m.tripId) ?? 0;
    const res = m.outcome === "H" ? "h" : m.outcome === "A" ? "w" : "l";
    for (const id of m.sideA) add(id, course, res, y, m.segment);
    for (const id of m.sideB) add(id, course, flip[res], y, m.segment);
  }
  for (const e of map.values()) e.years.sort((a, b) => a - b);
  return [...map.values()];
}

/** One golfer's courses, most matches first, then best record. */
export function golferCourses(d: ClubData, golferId: string): CourseRecord[] {
  return courseRecords(d)
    .filter((e) => e.golferId === golferId)
    .sort((a, b) => games(b.rec) - games(a.rec) || winPct(b.rec) - winPct(a.rec) || a.course.localeCompare(b.course));
}

/**
 * " since 2019" for a course the club played before match results were kept, so a record there
 * never claims more history than we have. Empty when the records cover every visit.
 */
export function sinceText(d: ClubData, records: CourseRecord[], course: string): string {
  const first = Math.min(...records.filter((e) => e.course === course).flatMap((e) => e.years));
  const earlier = d.historic.some((h) => {
    const y = d.trips.find((t) => t.id === h.trip_id)?.year ?? 0;
    return h.kind === "course" && h.details.course === course && y !== FOUNDING_YEAR && y < first;
  });
  return earlier ? ` since ${first}` : "";
}
