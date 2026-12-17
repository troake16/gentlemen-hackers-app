import { SUPABASE_URL } from "@/lib/supabase/env";

/** Public URL for an object in a public bucket (avatars, logos). Adds a cache-buster when given. */
export function publicUrl(bucket: "avatars" | "logos", path: string | null, version?: string | number) {
  if (!path) return null;
  return `${SUPABASE_URL}/storage/v1/object/public/${bucket}/${path}${version ? `?v=${version}` : ""}`;
}

/**
 * URL for a team's logo. logo_path is either a path in the public `logos` bucket
 * (uploaded from Admin > Teams) or a site path like /brand/teams/2024/team-roake.webp
 * for the historic logos that ship with the app.
 */
export function teamLogoUrl(path: string | null, version?: string | number) {
  if (!path) return null;
  if (path.startsWith("/")) return path;
  return publicUrl("logos", path, version);
}
