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

/**
 * The version of a logo to use at small sizes. The 2027 crests ship with a mascot-only
 * "mark" next to them (team-brash.webp, team-brash-mark.webp) because the lettering is
 * unreadable at list size. Any other logo, including one uploaded in Admin, is used as is.
 */
export function smallLogoPath(path: string | null) {
  return path?.replace(/^(\/brand\/teams\/2027\/team-[a-z]+)\.webp$/, "$1-mark.webp") ?? null;
}

/** URL for a course photo: a site path (/courses/...) or a path in the public `logos` bucket. */
export function coursePhotoUrl(path: string) {
  return path.startsWith("/") ? path : publicUrl("logos", path)!;
}

/** Photos that ship with the app, used until the course-photos migration adds courses.photos. */
const BUILT_IN_COURSE_PHOTOS: Record<string, { slug: string; n: number; credit: string }> = {
  "Ocean Pines Golf Club": { slug: "ocean-pines", n: 3, credit: "Ocean Pines Golf Club" },
  "River Run Golf Club": { slug: "river-run", n: 3, credit: "River Run Golf Club" },
  "Bear Trap Dunes": { slug: "bear-trap-dunes", n: 2, credit: "Bear Trap Dunes Golf Club" },
};

/** A course's photos: its own list once the column exists, else the built-in set for that name. */
export function coursePhotos(course: { name: string; photos?: { path: string; credit: string | null }[] | null } | undefined | null) {
  if (!course) return [];
  if (Array.isArray(course.photos)) return course.photos;
  const b = BUILT_IN_COURSE_PHOTOS[course.name];
  return b ? Array.from({ length: b.n }, (_, i) => ({ path: `/courses/${b.slug}/${i + 1}.jpg`, credit: b.credit })) : [];
}
