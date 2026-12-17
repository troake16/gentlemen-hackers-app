import Image from "next/image";
import type { Team } from "@/lib/db";
import { teamLogoUrl } from "@/lib/storage";

/**
 * A team's logo, letterboxed so it fits a size x size box (or size tall x width wide,
 * so wordmark logos can run wider). width "auto" keeps the logo's own proportions.
 * Falls back to the team's color dot.
 */
export function TeamLogo({
  team,
  size,
  width = size,
  className = "",
}: {
  team: Team | undefined;
  size: number;
  width?: number | "auto";
  className?: string;
}) {
  const src = teamLogoUrl(team?.logo_path ?? null);
  if (!src) {
    const dot = Math.max(10, Math.round(size / 3));
    return (
      <span className="flex shrink-0 items-center justify-center" style={{ width: width === "auto" ? size : width, height: size }}>
        <span className="rounded-full" style={{ width: dot, height: dot, background: team?.color ?? "#ccc" }} />
      </span>
    );
  }
  return (
    <Image
      src={src}
      alt={`${team?.name ?? "Team"} logo`}
      width={width === "auto" ? size * 3 : width}
      height={size}
      className={`shrink-0 object-contain ${className}`}
      style={width === "auto" ? { height: size, width: "auto", maxWidth: size * 3 } : { width, height: size }}
      unoptimized={!src.startsWith("/")}
    />
  );
}
