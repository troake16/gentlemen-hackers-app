import { UserRound } from "lucide-react";
import { golferName, type Golfer } from "@/lib/db";
import { publicUrl } from "@/lib/storage";

export function Avatar({ golfer, size = 48, ring }: { golfer: Pick<Golfer, "avatar_path" | "first_name" | "last_name" | "nickname">; size?: number; ring?: string }) {
  const url = publicUrl("avatars", golfer.avatar_path);
  return (
    <span
      className="relative inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full bg-parchment text-navy/40"
      style={{ width: size, height: size, boxShadow: ring ? `0 0 0 3px ${ring}` : undefined }}
    >
      {url ? (
        // eslint-disable-next-line @next/next/no-img-element -- user uploads from Supabase Storage
        <img src={url} alt={golferName(golfer)} className="size-full object-cover" />
      ) : (
        <UserRound style={{ width: size * 0.55, height: size * 0.55 }} />
      )}
    </span>
  );
}
