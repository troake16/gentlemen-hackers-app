/**
 * DEMO DATA ONLY. A full 2027 weekend used when Supabase isn't configured (local dev),
 * so Home, scoring and the leaderboard can be clicked through and screenshotted.
 */
import type { Course, Golfer, Group, GroupPlayer, HoleScoreRow, MatchRow, Round, Team, TeamMember, Tee, Trip } from "@/lib/db";
import { buildSaturdayMatches, buildSundayMatches, sideKey, type MiniMatch } from "@/lib/scoring";
import type { Tournament } from "@/lib/live";

const PAR = [4, 4, 3, 5, 4, 4, 3, 4, 5, 4, 4, 3, 5, 4, 4, 3, 4, 5];

const TEAMS: [string, string, string[]][] = [
  ["Bordino", "#1b3768", ["Bordino", "Fernandez", "Cupples", "Rivera"]],
  ["Brash", "#141414", ["Brash", "Arthur", "Orlando", "Reinhardt"]],
  ["Mastrobattista", "#fec505", ["Mastrobattista", "Roake", "Martin", "Bartiromo"]],
  ["Simkovich", "#5db909", ["Simkovich", "McManus", "Nichols", "Calabria"]],
];

/** The demo "signed-in" golfer. */
export const DEMO_ME_ID = "g-roake";

// Small deterministic generator so the demo looks the same on every load.
let seed = 7;
const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
const strokes = (par: number, skill: number) => {
  const r = rand() + skill;
  return par + (r < 0.12 ? -1 : r < 0.62 ? 0 : r < 0.9 ? 1 : 2);
};

export function demoTournament(): Tournament {
  seed = 7;
  const trip: Trip = {
    id: "trip-2027",
    year: 2027,
    name: "Ocean City, MD",
    location: "Ocean City, MD",
    start_date: "2027-04-09",
    end_date: "2027-04-11",
    first_tee_at: "2027-04-09T08:00:00-04:00",
    is_active: true,
    lodging: { name: "Home Base", address: "112 75th St, Ocean City, MD" },
    rules_md: null,
    champion_team_name: null,
    mvp_golfer_id: null,
    notes: null,
  };
  const teams: Team[] = TEAMS.map(([name, color], i) => ({
    id: `t${i + 1}`,
    trip_id: trip.id,
    name,
    color,
    logo_path: `/brand/teams/2027/team-${name.toLowerCase()}.webp`,
    captain_id: null,
    final_position: null,
    final_points: null,
  }));
  const golfers: Golfer[] = TEAMS.flatMap(([, , names]) =>
    names.map((last) => ({
      id: `g-${last.toLowerCase()}`,
      user_id: null,
      role: last === "Roake" ? ("admin" as const) : ("member" as const),
      first_name: last === "Roake" ? "Tim" : "",
      last_name: last,
      nickname: null,
      bio: null,
      tagline: null,
      avatar_path: null,
      first_year: 2016,
      active: true,
    })),
  );
  const members: TeamMember[] = TEAMS.flatMap(([, , names], i) => names.map((last) => ({ team_id: `t${i + 1}`, golfer_id: `g-${last.toLowerCase()}`, trip_id: trip.id })));
  const roster = (t: number) => TEAMS[t][2].map((l) => `g-${l.toLowerCase()}`);

  const courses: Course[] = [
    { id: "c1", name: "Ocean Pines Golf Club", address: "100 Clubhouse Dr, Berlin, MD 21811", website: null },
    { id: "c2", name: "River Run Golf Club", address: "11605 Masters Ln, Berlin, MD 21811", website: null },
    { id: "c3", name: "Bear Trap Dunes", address: "7 Clubhouse Dr, Ocean View, DE 19970", website: null },
  ];
  const tees: Tee[] = courses.map((c, i) => ({ id: `tee${i + 1}`, course_id: c.id, name: ["Green", "White", "Blue/White"][i], par: PAR, yardage: null, handicap: null, rating: null, slope: null }));
  const rounds: Round[] = [1, 2, 3].map((d) => ({
    id: `r${d}`,
    trip_id: trip.id,
    day_number: d,
    play_date: `2027-04-${String(8 + d).padStart(2, "0")}`,
    format: (["team_scramble", "pairs_rotation", "singles_rotation"] as const)[d - 1],
    course_id: `c${d}`,
    tee_id: `tee${d}`,
    status: d === 1 ? "final" : d === 2 ? "live" : "scheduled",
    locked: d === 1,
  }));

  const groups: Group[] = [];
  const players: GroupPlayer[] = [];
  const matches: MatchRow[] = [];
  const scores: HoleScoreRow[] = [];
  const tee = (day: number, i: number) => `2027-04-${String(8 + day).padStart(2, "0")}T${String(8 + Math.floor((i * 9) / 60)).padStart(2, "0")}:${String((i * 9) % 60).padStart(2, "0")}:00-04:00`;
  const addGroup = (round: number, i: number) => {
    const g: Group = { id: `r${round}-g${i + 1}`, round_id: `r${round}`, name: `Group ${i + 1}`, tee_time: tee(round, i), tee_id: null, scorer_id: null, sort: i };
    groups.push(g);
    return g;
  };
  const score = (g: Group, hole: number, subject: { golfer_id?: string; side_key?: string }, n: number) =>
    scores.push({ id: `s-${g.id}-${hole}-${subject.golfer_id ?? subject.side_key}`, round_id: g.round_id, group_id: g.id, hole, golfer_id: subject.golfer_id ?? null, side_key: subject.side_key ?? null, strokes: n, updated_at: "2027-04-09T12:00:00Z" });
  const addMatches = (list: MiniMatch[], groupId: string) =>
    list.forEach((m) =>
      matches.push({ id: m.id, round_id: m.roundId, group_id: groupId, segment: m.segment, format: m.format, team_a_id: m.sideA.teamId, team_b_id: m.sideB.teamId, side_a: m.sideA.golferIds, side_b: m.sideB.golferIds }),
    );

  // Friday: one group per team, all 18 in.
  [0, 1, 2, 3].forEach((t) => {
    const g = addGroup(1, t);
    roster(t).forEach((golfer_id) => players.push({ group_id: g.id, golfer_id, team_id: `t${t + 1}`, side: null, seed: null }));
    for (let h = 1; h <= 18; h++) score(g, h, { side_key: `t${t + 1}` }, strokes(PAR[h - 1], -0.35 + t * 0.04));
  });

  // Saturday: t1 v t2 and t3 v t4, two groups each. Partway through.
  const satPairs: [number, number][] = [[0, 1], [2, 3], [0, 1], [2, 3]];
  const satThru = [9, 8, 10, 7];
  satPairs.forEach(([x, y], i) => {
    const g = addGroup(2, i);
    const half = i < 2 ? [0, 2] : [2, 4];
    const a = { teamId: `t${x + 1}`, golferIds: roster(x).slice(...half) };
    const b = { teamId: `t${y + 1}`, golferIds: roster(y).slice(...half) };
    [a, b].forEach((s) => s.golferIds.forEach((golfer_id) => players.push({ group_id: g.id, golfer_id, team_id: s.teamId, side: sideKey(s), seed: null })));
    addMatches(buildSaturdayMatches(`r2`, g.id, a, b), g.id);
    for (let h = 1; h <= satThru[i]; h++) {
      [a, b].forEach((s) => score(g, h, { side_key: sideKey(s) }, strokes(PAR[h - 1], -0.15)));
    }
  });

  // Sunday: four foursomes, one golfer from each team, seeded 1-4. Not started.
  [0, 1, 2, 3].forEach((i) => {
    const g = addGroup(3, i);
    const seeded = [2, 0, 3, 1].map((t) => ({ golferId: roster(t)[i], teamId: `t${t + 1}` }));
    seeded.forEach((s, k) => players.push({ group_id: g.id, golfer_id: s.golferId, team_id: s.teamId, side: null, seed: k + 1 }));
    addMatches(buildSundayMatches("r3", g.id, seeded), g.id);
  });

  return { trip, teams, members, golfers, rounds, tees, courses, groups, players, matches, scores };
}

