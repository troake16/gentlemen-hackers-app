"use client";

import Link from "next/link";
import { MapPin, Navigation, PencilLine } from "lucide-react";
import { Card } from "@/app/_home/ui";
import { golferName, type Group, type Round, ROUND_DAYS } from "@/lib/db";
import { mapLinks } from "@/lib/format";
import type { Tournament } from "@/lib/live";
import { clock } from "@/lib/today";

/** One-line "how today works", shown the night before and on the day. */
const HOW_IT_WORKS: Record<Round["format"], string> = {
  team_scramble: "Your whole team plays one ball, best shot every time. Lowest score takes 4 points, then 3, 2, 1.",
  pairs_rotation: "You and your partner play the same pair all day. The format changes every 6 holes: scramble, then four-ball, then modified alt shot. 1 point per 6 holes.",
  singles_rotation: "You play the other three in your group, one at a time, 6 holes each. 1 point per match.",
};

/** Tee time, course, who you're with, directions and the big score button. */
export function RoundCard({
  t,
  round,
  group,
  now,
  holesIn,
  spectator,
  label,
  compact = false,
}: {
  t: Tournament;
  round: Round;
  group: Group | undefined;
  now: number;
  holesIn: number;
  spectator: boolean;
  label: string;
  /** Once scoring is under way: small tee time, no format explainer. */
  compact?: boolean;
}) {
  const day = ROUND_DAYS.find((d) => d.day === round.day_number);
  const course = t.courses.find((c) => c.id === round.course_id);
  const tee = t.tees.find((x) => x.id === (group?.tee_id ?? round.tee_id));
  const firstTee = t.groups.filter((g) => g.round_id === round.id && g.tee_time).map((g) => g.tee_time!).sort()[0];
  const teeTime = group?.tee_time ?? null;
  const mins = teeTime ? Math.round((new Date(teeTime).getTime() - now) / 60000) : null;
  const playing = group ? t.players.filter((p) => p.group_id === group.id) : [];
  const names = playing
    .map((p) => t.golfers.find((g) => g.id === p.golfer_id))
    .filter(Boolean)
    .map((g) => ({ name: golferName(g!), color: t.teams.find((x) => x.id === playing.find((p) => p.golfer_id === g!.id)?.team_id)?.color ?? "#999" }));
  const m = course?.address ? mapLinks(`${course.name}, ${course.address}`) : course ? mapLinks(course.name) : null;
  const isToday = label === "Today";

  return (
    <Card className={isToday && !compact ? "border-2 border-crimson" : ""}>
      <p className="text-sm font-semibold tracking-wider text-crimson uppercase">
        {compact ? `Your group · ${group?.name ?? ""}` : `${label} · ${day?.label}`}
      </p>
      {compact ? (
        teeTime && <p className="mt-1 text-base font-semibold text-navy">Tee time {clock(teeTime)}</p>
      ) : teeTime ? (
        <div className="mt-1 flex items-baseline gap-2">
          <p className="font-display text-5xl leading-none text-navy">{clock(teeTime)}</p>
          <p className="text-base font-medium text-ink/75">
            {group?.name}
            {isToday && mins !== null && holesIn === 0 && mins > 0 && mins < 600 && ` · in ${mins >= 60 ? `${Math.floor(mins / 60)}h ${mins % 60}m` : `${mins} min`}`}
          </p>
        </div>
      ) : (
        <p className="mt-1 text-lg font-semibold text-navy">{firstTee ? `First tee ${clock(firstTee)}` : "Tee times coming soon"}</p>
      )}
      {!compact && <p className="mt-1 text-base font-semibold">{day?.blurb}</p>}
      <p className="text-base text-ink/75">
        {course?.name ?? "Course TBD"}
        {tee && ` · ${tee.name} tees`}
      </p>
      {names.length > 0 && (
        <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1">
          {names.map((n) => (
            <span key={n.name} className="flex items-center gap-1.5 text-base">
              <span className="size-2.5 rounded-full" style={{ background: n.color }} /> {n.name}
            </span>
          ))}
        </div>
      )}
      {!compact && <p className="mt-3 rounded-lg bg-parchment px-3 py-2 text-sm text-ink/85">{HOW_IT_WORKS[round.format]}</p>}
      {m && (
        <div className="mt-3 grid grid-cols-2 gap-2 text-sm font-semibold">
          <a href={m.apple} className="flex h-11 items-center justify-center gap-1 rounded-lg bg-navy text-cream">
            <MapPin className="size-4" /> Apple Maps
          </a>
          <a href={m.google} className="flex h-11 items-center justify-center gap-1 rounded-lg border border-navy text-navy">
            <Navigation className="size-4" /> Google Maps
          </a>
        </div>
      )}
      {isToday && group && !spectator && !round.locked && (
        <Link href={`/score?group=${group.id}`} className="mt-3 flex h-16 items-center justify-center gap-2 rounded-xl bg-crimson text-xl font-semibold text-cream">
          <PencilLine className="size-6" /> {holesIn > 0 ? `Score my group · thru ${holesIn}` : "Score my group"}
        </Link>
      )}
    </Card>
  );
}

/** Slim score button that leads Home once scoring is under way. Before my group tees off it also shows my tee time. */
export function ScoreBar({ group, holesIn, now }: { group: Group; holesIn: number; now: number }) {
  const mins = group.tee_time ? Math.round((new Date(group.tee_time).getTime() - now) / 60000) : null;
  const waiting = holesIn === 0 && mins !== null && mins > 0;
  return (
    <Link href={`/score?group=${group.id}`} className="flex h-14 items-center justify-center gap-2 rounded-xl bg-crimson px-4 text-lg font-semibold text-cream shadow-sm">
      <PencilLine className="size-5 shrink-0" />
      <span className="truncate">
        {holesIn > 0 ? `Score my group · thru ${holesIn}` : waiting ? `You tee off ${clock(group.tee_time!)} · Score` : "Score my group"}
      </span>
    </Link>
  );
}
