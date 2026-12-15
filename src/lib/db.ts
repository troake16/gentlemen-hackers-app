/** Row shapes for the tables the app reads/writes (mirrors supabase/migrations). */
export type Role = "admin" | "member" | "spectator";

export interface Golfer {
  id: string;
  user_id: string | null;
  email: string | null;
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

export interface Trip {
  id: string;
  year: number;
  name: string;
  location: string | null;
  start_date: string | null;
  end_date: string | null;
  first_tee_at: string | null;
  is_active: boolean;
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

export interface TeamMember {
  team_id: string;
  golfer_id: string;
  trip_id: string;
}

export const golferName = (g: Pick<Golfer, "first_name" | "last_name" | "nickname">) =>
  [g.first_name, g.last_name].filter(Boolean).join(" ") || g.nickname || "Unnamed golfer";
