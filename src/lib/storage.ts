import { SUPABASE_URL } from "@/lib/supabase/env";

/** Public URL for an object in a public bucket (avatars, logos). Adds a cache-buster when given. */
export function publicUrl(bucket: "avatars" | "logos", path: string | null, version?: string | number) {
  if (!path) return null;
  return `${SUPABASE_URL}/storage/v1/object/public/${bucket}/${path}${version ? `?v=${version}` : ""}`;
}
