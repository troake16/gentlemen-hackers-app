import Image from "next/image";
import type { Team } from "@/lib/db";
import { textOn } from "@/lib/color";
import { smallLogoPath, teamLogoUrl } from "@/lib/storage";

type LogoTeam = Pick<Team, "name" | "color"> & { logo_path?: string | null };

/** "Brash" -> "B", "Team McManus" -> "M", "Sugar Skulls" -> "SS". */
export function teamInitials(name: string) {
  const words = name.replace(/^team\s+/i, "").split(/\s+/).filter(Boolean);
  return words.slice(0, 2).map((w) => w[0]!.toUpperCase()).join("") || "?";
}

/** Stand-in crest until a team's logo is uploaded: a shield in the team color with its initials. */
export function LogoPlaceholder({ team, size }: { team: LogoTeam | undefined; size: number }) {
  const color = team?.color ?? "#9ca3af";
  const initials = teamInitials(team?.name ?? "");
  return (
    <svg width={size} height={size} viewBox="0 0 40 40" className="shrink-0" role="img" aria-label={`${team?.name ?? "Team"} logo placeholder`}>
      <path d="M20 2 L35 7 V19 C35 29 28 35 20 38 C12 35 5 29 5 19 V7 Z" fill={color} stroke="#141414" strokeOpacity="0.15" strokeWidth="1.5" />
      <path d="M20 6 L31.5 9.8 V19 C31.5 27 26 32 20 34.6 C14 32 8.5 27 8.5 19 V9.8 Z" fill="none" stroke={textOn(color)} strokeOpacity="0.45" strokeWidth="1" />
      <text x="20" y="21" textAnchor="middle" dominantBaseline="middle" fontSize={initials.length > 1 ? 12 : 16} fontWeight="800" fill={textOn(color)} fontFamily="inherit">
        {initials}
      </text>
    </svg>
  );
}

/** Below this height a crest's lettering is unreadable, so the mascot-only mark is used if there is one. */
const CREST_MIN_SIZE = 60;

/**
 * A team's logo, letterboxed so it fits a size x size box (or size tall x width wide,
 * so wordmark logos can run wider). width "auto" keeps the logo's own proportions.
 * Falls back to the team's color dot, or with `placeholder` to a shield with the team's initials.
 */
export function TeamLogo({
  team,
  size,
  width = size,
  className = "",
  placeholder = false,
}: {
  team: LogoTeam | undefined;
  size: number;
  width?: number | "auto";
  className?: string;
  placeholder?: boolean;
}) {
  const path = team?.logo_path ?? null;
  const src = teamLogoUrl(size < CREST_MIN_SIZE ? smallLogoPath(path) : path);
  if (!src && placeholder) return <LogoPlaceholder team={team} size={size} />;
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
