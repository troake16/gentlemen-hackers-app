import { shortName, teamLabel } from "@/lib/db";
import { COURSE_MIN_MATCHES, courseRecords, courseShortName, sinceText } from "@/lib/course-stats";
import { FOUNDING_YEAR } from "@/lib/founding";
import { golferHistory, recText, type ClubData, type Rec } from "@/lib/history";
import { aces, bestPartnerships, bestScrambles, bestWinPct, careerRecords, careerWins, mostTitles, perfectWeekends, winPct } from "@/lib/record-book";

/** One true, bragging-rights stat for the Home page. */
export interface FunStat {
  key: string;
  /** Stats of a kind (all head-to-heads, all 0-fers...) share a group so no one kind floods the rotation. */
  group: string;
  /** Short label above the stat, e.g. "Trash talk". */
  tag: string;
  text: string;
  /** Everyone the stat is about. It only shows while all of them are active members. */
  who: string[];
  href?: string;
}

const games = (r: Rec) => r.w + r.l + r.h;
const list = (names: string[]) => (names.length <= 1 ? (names[0] ?? "") : `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`);

/**
 * Every fun stat the archive supports. All come from the same counts as the Record Book and
 * golfer profiles, so they're always true. Records count everyone, but a stat about anyone who
 * isn't an active member is left out. The 2015 founding trip never counts toward records.
 */
export function funStats(d: ClubData): FunStat[] {
  const name = (id: string) => shortName(d.golfers.find((g) => g.id === id), d.golfers);
  const yearOf = (tripId: string) => d.trips.find((t) => t.id === tripId)?.year ?? 0;
  const profile = (id: string) => `/golfer/${id}`;
  const active = new Set(d.golfers.filter((g) => g.active !== false).map((g) => g.id));
  const out: FunStat[] = [];
  const histories = new Map(d.golfers.map((g) => [g.id, golferHistory(d, g.id)]));

  // Titles
  const titles = mostTitles(d, 1);
  if (titles.length && titles[0].years.length > 1) {
    const n = titles[0].years.length;
    out.push({
      key: "titles",
      who: titles.map((t) => t.golferId),
      group: "titles",
      tag: "Trophy room",
      text:
        titles.length === 1
          ? `${name(titles[0].golferId)} has ${n} titles, the most in club history.`
          : `${list(titles.map((t) => name(t.golferId)))} share the club record with ${n} titles each.`,
      href: "/club/records",
    });
  }

  // MVPs
  const mvps = d.golfers
    .map((g) => ({ id: g.id, years: [...new Set(histories.get(g.id)!.trophies.filter((t) => t.kind === "mvp" || t.kind === "co_mvp").map((t) => t.year))].sort() }))
    .filter((x) => x.years.length > 0)
    .sort((a, b) => b.years.length - a.years.length);
  const top = mvps.filter((x) => x.years.length === mvps[0]?.years.length);
  if (top.length && top[0].years.length > 1) {
    out.push({
      key: "mvps",
      who: top.map((x) => x.id),
      group: "mvps",
      tag: "Hardware",
      text:
        top.length === 1
          ? `${name(top[0].id)} is the only ${top[0].years.length}-time MVP (${top[0].years.join(", ")}).`
          : `${list(top.map((x) => name(x.id)))} are the club's ${top[0].years.length}-time MVPs.`,
      href: top.length === 1 ? profile(top[0].id) : "/club/records",
    });
  }
  const lastMvp = Math.max(0, ...mvps.flatMap((x) => x.years));
  if (lastMvp) {
    const who = mvps.filter((x) => x.years.includes(lastMvp));
    out.push({
      key: "reigning-mvp",
      who: who.map((x) => x.id),
      group: "reigning-mvp",
      tag: "Reigning MVP",
      text: `${list(who.map((x) => name(x.id)))} ${who.length > 1 ? "were co-MVPs" : "was MVP"} in ${lastMvp}. Everyone else is chasing.`,
      href: who.length === 1 ? profile(who[0].id) : "/club/records",
    });
  }

  // Weekends: perfect, sweeps, best undefeated, and the 0-fers.
  const { perfect, nearMisses } = perfectWeekends(d);
  const real = <T extends { year: number }>(xs: T[]) => xs.filter((x) => x.year !== FOUNDING_YEAR);
  for (const e of real(perfect)) {
    out.push({ who: [e.golferId], key: `perfect-${e.golferId}-${e.year}`, group: "perfect", tag: "Perfect weekend", text: `${name(e.golferId)} scored a perfect ${e.points} points in ${e.year}.`, href: profile(e.golferId) });
  }
  for (const e of real(nearMisses)) {
    out.push({ who: [e.golferId], key: `sweep-${e.golferId}-${e.year}`, group: "sweep", tag: "Clean sweep", text: `${name(e.golferId)} went ${recText(e.rec)} in ${e.year}. Not a single match lost.`, href: profile(e.golferId) });
  }
  const weekends = d.historic
    .filter((h) => h.kind === "player_weekend" && h.golfer_id && yearOf(h.trip_id) !== FOUNDING_YEAR)
    .map((h) => ({ id: h.golfer_id!, year: yearOf(h.trip_id), rec: { w: Number(h.details.wins ?? 0), l: Number(h.details.losses ?? 0), h: Number(h.details.halves ?? 0) } }));
  for (const e of weekends) {
    if (e.rec.l === 0 && e.rec.w >= 4 && e.rec.h > 0) {
      out.push({ who: [e.id], key: `unbeaten-${e.id}-${e.year}`, group: "unbeaten", tag: "Unbeaten", text: `${name(e.id)} went ${recText(e.rec)} in ${e.year} without losing a match.`, href: profile(e.id) });
    }
    if (e.rec.w === 0 && e.rec.l >= 4) {
      out.push({ who: [e.id], key: `winless-${e.id}-${e.year}`, group: "winless", tag: "Trash talk", text: `${name(e.id)} went ${recText(e.rec)} in ${e.year}. Zero match wins all weekend.`, href: profile(e.id) });
    }
  }

  // Career
  const wins = careerWins(d, 1);
  if (wins.length === 1) {
    out.push({ who: [wins[0].golferId], key: "career-wins", group: "career-wins", tag: "All-time", text: `${name(wins[0].golferId)} has ${wins[0].rec.w} career match wins, the most in club history.`, href: profile(wins[0].golferId) });
  }
  const pct = bestWinPct(d, 1);
  if (pct.length === 1) {
    const e = pct[0];
    out.push({
      key: "win-pct",
      who: [e.golferId],
      group: "win-pct",
      tag: "All-time",
      text: `${name(e.golferId)} wins ${Math.round(winPct(e.rec) * 100)}% of matches (${recText(e.rec)}), the best in the club.`,
      href: profile(e.golferId),
    });
  }
  const losses = careerRecords(d).sort((a, b) => b.rec.l - a.rec.l);
  if (losses.length && losses[0].rec.l > 0 && (losses.length === 1 || losses[1].rec.l < losses[0].rec.l)) {
    out.push({ who: [losses[0].golferId], key: "career-losses", group: "career-losses", tag: "Trash talk", text: `${name(losses[0].golferId)} has lost ${losses[0].rec.l} matches, more than anyone in club history.`, href: profile(losses[0].golferId) });
  }

  // Partnerships and Friday
  const pair = bestPartnerships(d, 1);
  if (pair.length === 1) {
    const [a, b] = pair[0].pair;
    out.push({ who: [a, b], key: "partners", group: "partners", tag: "Best team", text: `${name(a)} & ${name(b)} are ${recText(pair[0].rec)} together on Saturdays.`, href: "/club/records" });
  }
  const scramble = bestScrambles(d, 1);
  if (scramble.length === 1) {
    const s = scramble[0];
    const toPar = s.toPar === 0 ? "even par" : s.toPar < 0 ? `${s.toPar}` : `+${s.toPar}`;
    out.push({ who: s.roster, key: "scramble", group: "scramble", tag: "Friday scramble", text: `${teamLabel(s.teamName)} shot ${toPar} in ${s.year}, the best Friday scramble on record.`, href: "/club/records" });
  }
  for (const a of aces(d)) {
    out.push({ who: [a.golfer_id], key: `ace-${a.id}`, group: "ace", tag: "Hole-in-one", text: `${name(a.golfer_id)} made a hole-in-one in ${a.year}${a.note ? `: ${a.note}` : ""}.`, href: profile(a.golfer_id) });
  }

  // Sunday singles head-to-heads: at least 3 meetings and one side clearly ahead.
  for (const [id, h] of histories) {
    for (const [opp, r] of h.h2h) {
      if (games(r) >= 3 && r.w - r.l >= 2) {
        out.push({ who: [id, opp], key: `h2h-${id}-${opp}`, group: "h2h", tag: "Head to head", text: `${name(id)} is ${recText(r)} against ${name(opp)} in Sunday singles.`, href: profile(id) });
      }
    }
  }

  // Courses: who owns them, who they own, and what happened last time at this year's courses.
  const atCourse = courseRecords(d);
  const place = courseShortName;
  for (const course of [...new Set(atCourse.map((e) => e.course))]) {
    const since = sinceText(d, atCourse, course);
    const here = atCourse.filter((e) => e.course === course && games(e.rec) >= COURSE_MIN_MATCHES).sort((a, b) => winPct(b.rec) - winPct(a.rec));
    const king = here.length > 1 && winPct(here[0].rec) > winPct(here[1].rec) ? here[0] : null;
    if (king) {
      out.push({
        key: `course-best-${course}`,
        who: [king.golferId],
        group: "course-best",
        tag: "Course king",
        text: `${name(king.golferId)} is ${recText(king.rec)} at ${place(course)}${since}, the best record there with ${COURSE_MIN_MATCHES}+ matches.`,
        href: profile(king.golferId),
      });
    }
    for (const e of here) {
      const pct = winPct(e.rec);
      if (e !== king && pct >= 0.7) {
        out.push({ who: [e.golferId], key: `course-loves-${course}-${e.golferId}`, group: "course-loves", tag: "Horse for the course", text: `${name(e.golferId)} is ${recText(e.rec)} at ${place(course)}${since}.`, href: profile(e.golferId) });
      }
      if (pct < 1 / 3) {
        out.push({ who: [e.golferId], key: `course-hates-${course}-${e.golferId}`, group: "course-hates", tag: "Trash talk", text: `${place(course)} has not been kind to ${name(e.golferId)}: ${recText(e.rec)} there${since}.`, href: profile(e.golferId) });
      }
    }
    for (const e of atCourse.filter((x) => x.course === course)) {
      e.segments.forEach((r, i) => {
        const holes = ["the first six", "the middle six", "the last six"][i];
        if (r.w >= 4 && r.l === 0) {
          out.push({ who: [e.golferId], key: `course-six-${course}-${i}-${e.golferId}`, group: "course-six", tag: "Clutch", text: `${name(e.golferId)} is ${recText(r)} on ${holes} at ${place(course)}${since}.`, href: profile(e.golferId) });
        }
        if (r.l >= 4 && r.w === 0) {
          out.push({ who: [e.golferId], key: `course-six-${course}-${i}-${e.golferId}`, group: "course-six", tag: "Trash talk", text: `${name(e.golferId)} is ${recText(r)} on ${holes} at ${place(course)}${since}. Still looking for that first win.`, href: profile(e.golferId) });
        }
      });
    }
  }
  // Last visit to a course on the upcoming trip: anyone who swept it.
  const next = d.trips.find((t) => t.is_active);
  for (const r of d.rounds.filter((x) => x.trip_id === next?.id && !x.locked && x.status !== "final")) {
    const course = d.courses?.find((c) => c.id === r.course_id)?.name;
    const last = d.historic
      .filter((h) => h.kind === "course" && h.details.course === course)
      .map((h) => ({ trip: h.trip_id, day: h.label, year: yearOf(h.trip_id) }))
      .sort((a, b) => b.year - a.year)[0];
    if (!course || !last) continue;
    const visit = courseRecords({ ...d, matches: [], historic: d.historic.filter((h) => h.trip_id === last.trip && (h.kind === "course" ? h.label === last.day : h.details.day === last.day)) });
    for (const e of visit.filter((x) => x.rec.w >= 3 && x.rec.l === 0 && x.rec.h === 0)) {
      out.push({
        key: `course-return-${course}-${e.golferId}`,
        who: [e.golferId],
        group: "course-return",
        tag: "Back again",
        text: `${name(e.golferId)} went ${recText(e.rec)} the last time we played ${place(course)}, in ${last.year}. We're back there in ${next!.year}.`,
        href: profile(e.golferId),
      });
    }
  }
  // A winning record at every course played, for anyone who has seen at least five.
  for (const g of d.golfers) {
    const mine = atCourse.filter((e) => e.golferId === g.id);
    if (mine.length >= 5 && mine.every((e) => e.rec.w > e.rec.l)) {
      out.push({ who: [g.id], key: `course-travels-${g.id}`, group: "course-travels", tag: "Travels well", text: `${name(g.id)} has played matches at ${mine.length} courses and has a winning record at every one.`, href: profile(g.id) });
    }
  }

  // Longest wait for a first title (finished, competitive trips only).
  const finished = new Set(d.trips.filter((t) => t.year !== FOUNDING_YEAR && t.champion_team_name && !t.is_active).map((t) => t.year));
  const droughts = d.golfers
    .map((g) => {
      const h = histories.get(g.id)!;
      return { id: g.id, trips: h.years.filter((y) => finished.has(y.year)).length, titles: h.trophies.filter((t) => t.kind === "champion").length };
    })
    .filter((x) => x.titles === 0 && x.trips >= 4 && active.has(x.id))
    .sort((a, b) => b.trips - a.trips);
  if (droughts.length) {
    const most = droughts.filter((x) => x.trips === droughts[0].trips);
    out.push({
      key: "drought",
      who: most.map((x) => x.id),
      group: "drought",
      tag: "Trash talk",
      text: `${list(most.map((x) => name(x.id)))} ${most.length > 1 ? "have" : "has"} played ${most[0].trips} trips and ${most.length > 1 ? "are" : "is"} still waiting on a first title.`,
      href: most.length === 1 ? profile(most[0].id) : "/club/records",
    });
  }

  return out.filter((s) => s.who.every((id) => active.has(id)));
}

/** Calendar day in Ocean City (Eastern time) as YYYY-MM-DD, so the stat flips at midnight there for everyone. */
export function easternDay(ms: number): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/New_York", year: "numeric", month: "2-digit", day: "2-digit" }).format(ms);
}

/**
 * Stat of the day: the same for everyone on a given (Eastern) day. Days cycle through the
 * kinds of stat in turn, then step to the next stat within each kind, so back-to-back days
 * never show the same kind and every stat comes up eventually.
 */
export function statOfTheDay(stats: FunStat[], day: string): FunStat | null {
  if (!stats.length) return null;
  const n = Math.round(Date.parse(`${day}T00:00:00Z`) / 86_400_000);
  const groups = [...new Set(stats.map((s) => s.group))].sort();
  const group = groups[n % groups.length];
  const items = stats.filter((s) => s.group === group).sort((a, b) => a.key.localeCompare(b.key));
  return items[Math.floor(n / groups.length) % items.length];
}
