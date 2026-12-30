/** Row shapes for the tables the app reads/writes (mirrors supabase/migrations). */
export type Role = "admin" | "member" | "spectator";

export interface Golfer {
  id: string;
  user_id: string | null;
  role: Role;
  first_name: string;
  last_name: string;
  nickname: string | null;
  bio: string | null;
  tagline: string | null;
  avatar_path: string | null;
  first_year: number | null;
  active: boolean;
}

/**
 * Every golfer column the app may read. Login emails are private, so the database refuses
 * `select("*")` here; the admin gets emails from `admin_logins()`. A new column needs adding
 * to this list and a `grant select (column) on golfers to authenticated`.
 */
export const GOLFER_COLUMNS = "id, user_id, role, first_name, last_name, nickname, bio, tagline, avatar_path, first_year, active";

export interface Award {
  id: string;
  golfer_id: string;
  year: number;
  kind: "champion" | "mvp" | "co_mvp" | "hole_in_one" | "other";
  note: string | null;
}

export interface Trip {
  id: string;
  year: number;
  name: string;
  location: string | null;
  start_date: string | null;
  end_date: string | null;
  first_tee_at: string | null;
  is_active: boolean;
  /** The admin's hidden practice copy. Missing before the practice-mode migration. */
  is_practice?: boolean;
  lodging: { name?: string; address?: string; notes?: string };
  rules_md: string | null;
  champion_team_name: string | null;
  mvp_golfer_id: string | null;
  notes: string | null;
}

export interface Team {
  id: string;
  trip_id: string;
  name: string;
  color: string;
  logo_path: string | null;
  captain_id: string | null;
  final_position: number | null;
  final_points: number | null;
}

/** "Team Brash", whether the team's name already says "Team" or not. */
export const teamLabel = (name: string | null | undefined) => {
  const n = (name ?? "").trim();
  if (!n) return "Their team";
  return /^team\b/i.test(n) ? n : `Team ${n}`;
};

export interface TeamMember {
  team_id: string;
  golfer_id: string;
  trip_id: string;
}

/** A golfer coming on the trip. He's a free agent until a TeamMember row puts him on a team. */
export interface FreeAgent {
  trip_id: string;
  golfer_id: string;
}

export const golferName = (g: Pick<Golfer, "first_name" | "last_name" | "nickname">) =>
  [g.first_name, g.last_name].filter(Boolean).join(" ") || g.nickname || "Unnamed golfer";

/**
 * Short name for tight spots ("Roake v Brash"): the last name, unless another golfer in `all`
 * shares it (the Bordino brothers), then with the first name or initial ("CJ Bordino", "M. Bordino").
 */
export const shortName = (g: Pick<Golfer, "id" | "first_name" | "last_name"> | undefined, all: Pick<Golfer, "id" | "last_name">[]) => {
  if (!g) return "";
  const shared = all.some((o) => o.id !== g.id && o.last_name.trim().toLowerCase() === g.last_name.trim().toLowerCase());
  if (!shared || !g.first_name) return g.last_name;
  const first = g.first_name.trim();
  return `${first.length <= 2 ? first : `${first[0]}.`} ${g.last_name}`;
};

export interface CoursePhoto {
  /** Site path that ships with the app (/courses/...) or a path in the public `logos` bucket. */
  path: string;
  credit: string | null;
}

export interface Course {
  id: string;
  name: string;
  address: string | null;
  website: string | null;
  /** Ordered; the first is the cover. Missing before the course-photos migration. */
  photos?: CoursePhoto[] | null;
  /** One line about the course, shown under its name on the weekend cards. */
  blurb?: string | null;
}

export interface Tee {
  id: string;
  course_id: string;
  name: string;
  par: number[];
  yardage: number[] | null;
  handicap: number[] | null;
  rating: number | null;
  slope: number | null;
}

/** A 9-hole loop at a multi-nine course (e.g. Bear Trap Dunes). */
export interface CourseNine {
  id: string;
  course_id: string;
  name: string;
  sort: number;
  par: number[];
  handicap: number[] | null;
  /** Handicaps that depend on the partner nine, keyed by that nine's name. */
  handicap_with: Record<string, number[]>;
  /** Yardage per tee set, keyed by tee name ("Back", "Club", ...). */
  yardages: Record<string, number[]>;
}

export type RoundFormat = "team_scramble" | "pairs_rotation" | "singles_rotation";

export interface Round {
  id: string;
  trip_id: string;
  day_number: number;
  play_date: string | null;
  format: RoundFormat;
  course_id: string | null;
  tee_id: string | null;
  status: "scheduled" | "live" | "final";
  locked: boolean;
}

export interface Group {
  id: string;
  round_id: string;
  name: string;
  tee_time: string | null;
  tee_id: string | null;
  scorer_id: string | null;
  sort: number;
}

export interface GroupPlayer {
  group_id: string;
  golfer_id: string;
  team_id: string;
  side: string | null;
  seed: number | null;
}

export interface MatchRow {
  id: string;
  round_id: string;
  group_id: string;
  segment: number;
  format: "two_man_scramble" | "four_ball" | "modified_alt_shot" | "singles";
  team_a_id: string;
  team_b_id: string;
  side_a: string[];
  side_b: string[];
}

export const ROUND_DAYS: { day: number; label: string; format: RoundFormat; blurb: string }[] = [
  { day: 1, label: "Friday", format: "team_scramble", blurb: "4-Man Team Scramble" },
  { day: 2, label: "Saturday", format: "pairs_rotation", blurb: "2v2 Rotating Formats" },
  { day: 3, label: "Sunday", format: "singles_rotation", blurb: "1v1 Rotating Singles" },
];

export interface HoleScoreRow {
  id: string;
  round_id: string;
  group_id: string;
  hole: number;
  golfer_id: string | null;
  side_key: string | null;
  strokes: number;
  updated_at: string;
}

export interface Article {
  id: string;
  title: string;
  /** One or two lines, shown in lists and in the Clubhouse announcement. */
  summary: string | null;
  body: string;
  byline: string | null;
  /** In the private `photos` bucket: articles/<article id>/<file>.jpg */
  cover_path: string | null;
  /** The database only shows drafts to the admin. */
  status: "draft" | "published";
  published_at: string | null;
  created_at: string;
  updated_at: string;
}
