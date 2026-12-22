"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";
import { Camera, ChevronRight, Clock, Flag, MapPin, Navigation, PencilLine, Radio, Share, Smartphone, Trophy } from "lucide-react";
import { ChecklistCard } from "@/components/checklist-card";
import { TeamLogo } from "@/components/team-logo";
import { textOn } from "@/lib/color";
import { CoursePhotos } from "@/components/course-photos";
import { ArchivePhoto, FunStatCard, MyCard } from "@/components/home-extras";
import { PushCard } from "@/components/push-card";
import { TiltCrest } from "@/components/tilt-crest";
import { TripHero } from "@/components/trip-hero";
import { tripLogo } from "@/lib/trip-logo";
import { golferName, ROUND_DAYS, shortName, teamLabel, type CoursePhoto, type Group, type Round } from "@/lib/db";
import { useClubData } from "@/lib/history";
import { roundComplete, scoreBook, toMiniMatch, tripDecided, useTournament, type LiveBoard, type Tournament } from "@/lib/live";
import type { Segment } from "@/lib/scoring";
import { tripPhase } from "@/lib/phase";
import { FORMAT_LABEL, resolveSideCards, scoreMiniMatch } from "@/lib/scoring";
import { ACTIVE_TRIP } from "@/lib/trip";
import { coursePhotos } from "@/lib/storage";
import { clock, localDay, useNow } from "@/lib/today";
import { useMe } from "@/lib/use-me";

/** One-line "how today works", shown the night before and on the day. */
const HOW_IT_WORKS: Record<Round["format"], string> = {
  team_scramble: "Your whole team plays one ball, best shot every time. Lowest score takes 4 points, then 3, 2, 1.",
  pairs_rotation: "You and your partner play the same pair all day. The format changes every 6 holes: scramble, then four-ball, then modified alt shot. 1 point per 6 holes.",
  singles_rotation: "You play the other three in your group, one at a time, 6 holes each. 1 point per match.",
};

const maps = (q: string) => ({
  apple: `https://maps.apple.com/?q=${encodeURIComponent(q)}`,
  google: `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(q)}`,
});

function Card({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return <div className={`rounded-xl border border-navy/10 bg-white p-4 shadow-sm ${className}`}>{children}</div>;
}

function WeekendCourse({
  r,
}: {
  r: { day: string; date: string | null; format: string; course: string; tees: string | null; blurb: string | null; address: string | null; photos: CoursePhoto[]; teeTime: string | null; firstTee?: boolean };
}) {
  const when = r.date ? `${r.day} · ${new Date(`${r.date}T12:00:00`).toLocaleDateString([], { month: "long", day: "numeric" })}` : r.day;
  const m = maps(r.address || `${r.course}, ${ACTIVE_TRIP.name}`);
  return (
    <div className="overflow-hidden rounded-xl border border-navy/10 bg-white shadow-sm">
      <CoursePhotos name={r.course} photos={r.photos} kicker={when} />
      <div className="p-4">
        <p className="flex items-center gap-2 text-base font-semibold text-navy">
          <Flag className="size-4 shrink-0 text-crimson" />
          {r.format}
          {r.tees && <span className="font-normal text-ink/60">· {r.tees} tees</span>}
        </p>
        {r.blurb && <p className="mt-1 text-sm text-ink/75">{r.blurb}</p>}
        <div className="mt-3 flex items-center gap-2 text-sm font-semibold">
          {r.teeTime && (
            <span className="flex items-center gap-1 rounded-lg bg-parchment px-3 py-2 text-navy">
              <Clock className="size-4" /> {r.firstTee ? `First tee ${clock(r.teeTime)}` : clock(r.teeTime)}
            </span>
          )}
          <a href={m.apple} className="flex items-center gap-1 rounded-lg border border-navy/30 px-3 py-2 text-navy">
            <MapPin className="size-4" /> Directions
          </a>
        </div>
      </div>
    </div>
  );
}

function SectionTitle({ children }: { children: React.ReactNode }) {
  return <h2 className="font-display text-2xl tracking-wide text-navy">{children}</h2>;
}

/** Home changes with the trip: get ready before, "what do I need right now" during, champions after. */
export function HomeToday() {
  const now = useNow();
  const me = useMe();
  const { t, board } = useTournament();

  const phase = t && now !== null ? tripPhase(t.trip, t.rounds, localDay(now)) : null;
  const myId = me?.golfer?.id ?? null;
  const spectator = me?.golfer?.role === "spectator";

  if (!phase || phase.kind === "pre" || !t || !board) {
    return <PreTrip t={t ?? null} myId={myId} spectator={spectator} />;
  }
  // Crown the champions as soon as the last match is in, without waiting for the round to be locked.
  if (phase.kind === "post" || tripDecided(board)) return <PostTrip t={t} board={board} today={phase.kind === "day" ? phase.round : null} myId={myId} />;

  const myGroup = (round: Round | null) =>
    round && myId ? t.groups.find((g) => g.round_id === round.id && t.players.some((p) => p.group_id === g.id && p.golfer_id === myId)) : undefined;
  const today = phase.round;
  const group = myGroup(today);
  const holesIn = group ? new Set(t.scores.filter((s) => s.group_id === group.id).map((s) => s.hole)).size : 0;
  const teeMs = group?.tee_time ? new Date(group.tee_time).getTime() : null;
  // My round is over once all 18 are in, or long after my tee time.
  const doneForDay = !today || today.locked || holesIn >= 18 || (teeMs !== null && now! - teeMs > 7 * 3600_000);

  // Once anyone has posted a score today, Home leads with the live picture instead of the tee time.
  const scoring = !!today && (today.status === "live" || t.scores.some((s) => s.round_id === today.id));
  const live = scoring && !doneForDay && !roundComplete(board, today);

  const todayCard = today && (
    <RoundCard t={t} round={today} group={group} now={now!} holesIn={holesIn} spectator={spectator} label="Today" />
  );
  const nextCard = phase.next && <RoundCard t={t} round={phase.next} group={myGroup(phase.next)} now={now!} holesIn={0} spectator={spectator} label="Tomorrow" />;

  return (
    <div>
      <TodayHeader t={t} round={doneForDay && phase.next ? phase.next : today} doneForDay={doneForDay} live={live} />
      <div className="space-y-5 px-4 py-5">
        {doneForDay ? (
          <>
            {nextCard}
            <Standings t={t} board={board} myId={myId} />
            {today && group && <MyMatches t={t} round={today} group={group} myId={myId!} title="How you did today" />}
          </>
        ) : scoring && today ? (
          <>
            {group && !spectator && !today.locked && <ScoreBar group={group} holesIn={holesIn} now={now!} />}
            {today.format === "team_scramble" ? (
              // Friday: the scramble itself is the story, so today's scores come first.
              <>
                <TodayBoard t={t} board={board} round={today} myGroupId={group?.id ?? null} />
                <Standings t={t} board={board} myId={myId} />
              </>
            ) : (
              <>
                <Standings t={t} board={board} myId={myId} />
                {group && holesIn > 0 && <MyMatches t={t} round={today} group={group} myId={myId!} title="Your matches" />}
                <TodayBoard t={t} board={board} round={today} myGroupId={group?.id ?? null} />
              </>
            )}
            {spectator || !group ? null : <RoundCard t={t} round={today} group={group} now={now!} holesIn={holesIn} spectator label="Today" compact />}
            {nextCard}
          </>
        ) : (
          <>
            {todayCard}
            {today && group && holesIn > 0 && <MyMatches t={t} round={today} group={group} myId={myId!} title="Your matches" />}
            <Standings t={t} board={board} myId={myId} />
            {nextCard}
          </>
        )}
        <Link href="/trip" className="flex h-12 items-center justify-between rounded-xl border border-navy/20 bg-white px-4 font-semibold text-navy">
          Full schedule, lodging and rules <ChevronRight className="size-5" />
        </Link>
      </div>
    </div>
  );
}

function TodayHeader({ t, round, doneForDay, live }: { t: Tournament; round: Round | null; doneForDay: boolean; live: boolean }) {
  const day = round ? ROUND_DAYS.find((d) => d.day === round.day_number) : null;
  const course = round ? t.courses.find((c) => c.id === round.course_id) : null;
  return (
    <section className="pt-safe bg-navy text-cream">
      <div className="flex items-center gap-3 px-5 pt-5 pb-4">
        <Image src={tripLogo(t.trip.year)} alt="" width={56} height={56} className="drop-shadow" />
        <div className="min-w-0">
          <p className="text-sm font-semibold tracking-[0.2em] text-cream/75 uppercase">
            {t.trip.year} · {doneForDay && round ? `Up next: ${day?.label}` : day ? `${day.label} · Round ${round!.day_number}` : t.trip.name}
          </p>
          <h1 className="font-display text-4xl leading-none tracking-wide">{day?.blurb ?? "Gentlemen Hackers"}</h1>
          {(course || live) && (
            <p className="flex items-center gap-2 text-sm text-cream/85">
              {live && (
                <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-crimson px-2 py-0.5 text-xs font-semibold tracking-wider text-cream uppercase">
                  <Radio className="size-3.5 animate-pulse" /> Live
                </span>
              )}
              {course && <span className="truncate">{course.name}</span>}
            </p>
          )}
        </div>
      </div>
      <div className="h-1 bg-crimson" />
    </section>
  );
}

/** Tee time, course, who you're with, directions and the big score button. */
function RoundCard({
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
  const m = course?.address ? maps(`${course.name}, ${course.address}`) : course ? maps(course.name) : null;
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
function ScoreBar({ group, holesIn, now }: { group: Group; holesIn: number; now: number }) {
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

/** Every group's live score in today's round: team to par on Friday, the match each group is on Saturday and Sunday. */
function TodayBoard({ t, board, round, myGroupId }: { t: Tournament; board: LiveBoard; round: Round; myGroupId: string | null }) {
  const team = (id: string) => t.teams.find((x) => x.id === id);
  const groupOrder = t.groups.filter((g) => g.round_id === round.id).sort((a, b) => (a.tee_time ?? "").localeCompare(b.tee_time ?? "") || a.name.localeCompare(b.name));
  const title = (
    <div className="flex items-center justify-between">
      <SectionTitle>Today&apos;s round</SectionTitle>
      <span className="flex items-center text-sm font-semibold text-navy">
        All matches <ChevronRight className="size-4" />
      </span>
    </div>
  );

  if (round.format === "team_scramble") {
    if (!board.friday) return null;
    const myTeam = myGroupId ? t.players.find((p) => p.group_id === myGroupId)?.team_id : null;
    return (
      <Link href="/leaderboard" className="block">
        <Card>
          {title}
          <div className="mt-2 divide-y divide-navy/5">
            {board.friday.standings.map((s) => {
              const tm = team(s.teamId);
              return (
                <div key={s.teamId} className={`flex items-center gap-3 rounded-lg px-2 py-2 ${s.teamId === myTeam ? "bg-parchment" : ""}`}>
                  <span className="w-7 text-base font-bold text-ink/70">{s.tied ? `T${s.position}` : s.position}</span>
                  <TeamLogo team={tm} size={28} placeholder />
                  <span className="min-w-0 flex-1 truncate text-base font-semibold">{tm?.name}</span>
                  <span className="text-right">
                    <span className="font-display text-2xl leading-none text-navy">{s.holesPlayed ? toPar(s.toPar) : "–"}</span>
                    <span className="block text-[13px] text-ink/70">{s.holesPlayed === 18 ? "F" : s.holesPlayed ? `Thru ${s.holesPlayed}` : "Not started"}</span>
                  </span>
                </div>
              );
            })}
          </div>
        </Card>
      </Link>
    );
  }

  // Each group is shown on the six holes it's playing now (its first unfinished segment, or its last once done).
  const today = board.matches.filter((m) => groupOrder.some((g) => g.id === m.groupId));
  if (!today.length) return null;
  const rows = groupOrder.flatMap((g) => {
    const mine = today.filter((m) => m.groupId === g.id);
    if (!mine.length) return [];
    const open = mine.filter((m) => m.result.state !== "final").map((m) => m.match.segment);
    const seg: Segment = open.length ? (Math.min(...open) as Segment) : (Math.max(...mine.map((m) => m.match.segment)) as Segment);
    return mine.filter((m) => m.match.segment === seg).map((m) => ({ ...m, group: g }));
  });
  const nm = (ids: string[]) => ids.map((id) => shortName(t.golfers.find((g) => g.id === id), t.golfers)).join(" & ");

  return (
    <Link href="/leaderboard" className="block">
      <Card>
        {title}
        <div className="mt-2 divide-y divide-navy/5">
          {rows.map(({ match, result, group }) => {
            const a = team(match.sideA.teamId);
            const b = team(match.sideB.teamId);
            const leadColor = result.margin > 0 ? a?.color : result.margin < 0 ? b?.color : undefined;
            const status =
              result.state === "not_started"
                ? "–"
                : result.state === "final"
                  ? result.margin === 0
                    ? "Halved"
                    : `${Math.abs(result.margin)} UP · F`
                  : result.margin === 0
                    ? `AS thru ${result.holesPlayed}`
                    : `${Math.abs(result.margin)} UP thru ${result.holesPlayed}`;
            return (
              <div key={match.id} className={`flex items-center gap-3 rounded-lg px-2 py-2 ${group.id === myGroupId ? "bg-parchment" : ""}`}>
                <div className="min-w-0 flex-1">
                  <p className="text-[13px] text-ink/70">
                    {group.name} · Holes {(match.segment - 1) * 6 + 1}–{match.segment * 6}
                  </p>
                  <p className={`truncate text-base ${result.margin > 0 ? "font-bold" : "font-semibold"}`}>
                    <span style={{ color: a?.color }}>●</span> {nm(match.sideA.golferIds)}
                  </p>
                  <p className={`truncate text-base ${result.margin < 0 ? "font-bold" : "font-semibold"}`}>
                    <span style={{ color: b?.color }}>●</span> {nm(match.sideB.golferIds)}
                  </p>
                </div>
                <span
                  className="shrink-0 rounded-full px-2.5 py-1 text-sm font-semibold whitespace-nowrap"
                  style={leadColor ? { background: leadColor, color: textOn(leadColor) } : { background: "#e5e7eb", color: "#374151" }}
                >
                  {status}
                </span>
              </div>
            );
          })}
        </div>
      </Card>
    </Link>
  );
}

const toPar = (n: number) => (n === 0 ? "E" : n > 0 ? `+${n}` : String(n));

/** My mini-matches today with live status, the current one highlighted. */
function MyMatches({ t, round, group, myId, title }: { t: Tournament; round: Round; group: Group; myId: string; title: string }) {
  const book = scoreBook(t.scores.filter((s) => s.group_id === group.id));
  const last = (id: string) => shortName(t.golfers.find((g) => g.id === id), t.golfers);
  const team = (id: string) => t.teams.find((x) => x.id === id);

  if (round.format === "team_scramble") {
    const teamId = t.players.find((p) => p.group_id === group.id)?.team_id;
    const card = teamId ? book.team[teamId] : undefined;
    const par = t.tees.find((x) => x.id === (group.tee_id ?? round.tee_id))?.par ?? [];
    const diffs = (card ?? []).map((s, i) => (s === null || !par[i] ? null : s - par[i])).filter((d): d is number => d !== null);
    if (!diffs.length) return null;
    const toPar = diffs.reduce((a, b) => a + b, 0);
    return (
      <Card>
        <SectionTitle>{title}</SectionTitle>
        <p className="mt-1 text-lg">
          {teamLabel(team(teamId!)?.name)}: <strong>{toPar === 0 ? "Even" : toPar > 0 ? `+${toPar}` : toPar}</strong> thru {diffs.length}
        </p>
      </Card>
    );
  }

  const mine = t.matches.filter((m) => m.group_id === group.id && (m.side_a.includes(myId) || m.side_b.includes(myId))).sort((a, b) => a.segment - b.segment);
  if (!mine.length) return null;
  return (
    <Card>
      <SectionTitle>{title}</SectionTitle>
      <div className="mt-2 divide-y divide-navy/10">
        {mine.map((m) => {
          const mm = toMiniMatch(m);
          const r = scoreMiniMatch(mm, resolveSideCards(mm, book));
          const iAmA = m.side_a.includes(myId);
          const us = iAmA ? r.margin : -r.margin;
          const opp = (iAmA ? m.side_b : m.side_a).map(last).join(" & ");
          const status =
            r.state === "not_started"
              ? "Not started"
              : r.state === "final"
                ? us > 0
                  ? `Won ${us} UP`
                  : us < 0
                    ? `Lost ${-us} DN`
                    : "Halved"
                : us === 0
                  ? `All square thru ${r.holesPlayed}`
                  : `${Math.abs(us)} ${us > 0 ? "UP" : "DN"} thru ${r.holesPlayed}`;
          const tone = r.state === "not_started" ? "text-ink/60" : us > 0 ? "text-emerald-700" : us < 0 ? "text-crimson" : "text-navy";
          return (
            <div key={m.id} className="flex items-center gap-3 py-2">
              <div className="min-w-0 flex-1">
                <p className="text-sm text-ink/70">
                  Holes {(m.segment - 1) * 6 + 1}–{m.segment * 6} · {FORMAT_LABEL[m.format]}
                </p>
                <p className="truncate text-base font-semibold">vs {opp}</p>
              </div>
              <p className={`shrink-0 text-base font-bold ${tone}`}>{status}</p>
            </div>
          );
        })}
      </div>
    </Card>
  );
}

/** Compact team standings; my team highlighted. Tap through to the full board. */
function Standings({ t, board, myId }: { t: Tournament; board: LiveBoard; myId: string | null }) {
  const myTeam = myId ? t.members.find((m) => m.golfer_id === myId)?.team_id : null;
  const live = board.standings.some((s) => s.projectedTotal !== s.total);
  return (
    <Link href="/leaderboard" className="block">
      <Card>
        <div className="flex items-center justify-between">
          <SectionTitle>Standings</SectionTitle>
          <span className="flex items-center text-sm font-semibold text-navy">
            Leaderboard <ChevronRight className="size-4" />
          </span>
        </div>
        <div className="mt-2 space-y-1">
          {board.standings.map((s) => {
            const team = t.teams.find((x) => x.id === s.teamId);
            return (
              <div key={s.teamId} className={`flex items-center gap-3 rounded-lg px-2 py-2 ${s.teamId === myTeam ? "bg-parchment" : ""}`}>
                <span className="w-6 text-base font-bold text-ink/70">
                  {s.tied ? "T" : ""}
                  {s.position}
                </span>
                <span className="h-6 w-1.5 rounded-full" style={{ background: team?.color }} />
                <span className="min-w-0 flex-1 truncate text-base font-semibold">{team?.name}</span>
                <span className="font-display text-3xl leading-none text-navy">{s.total}</span>
                {live && <span className="w-20 text-right text-sm whitespace-nowrap text-ink/70">{s.projectedTotal !== s.total ? `${s.projectedTotal} live` : ""}</span>}
              </div>
            );
          })}
        </div>
      </Card>
    </Link>
  );
}

/** `today` is set on the final day itself, when my own matches are still news. */
function PostTrip({ t, board, today, myId }: { t: Tournament; board: LiveBoard; today: Round | null; myId: string | null }) {
  const group = today && myId ? t.groups.find((g) => g.round_id === today.id && t.players.some((p) => p.group_id === g.id && p.golfer_id === myId)) : undefined;
  const champ = board.standings[0];
  const team = t.teams.find((x) => x.id === champ?.teamId);
  // Level on points, match record and holes won: they share it.
  const winners = board.standings.filter((s) => s.position === 1).map((s) => teamLabel(t.teams.find((x) => x.id === s.teamId)?.name));
  const name = t.trip.champion_team_name ? teamLabel(t.trip.champion_team_name) : winners.join(" & ");
  return (
    <div>
      <section className="pt-safe bg-navy text-center text-cream">
        <div className="px-5 pt-8 pb-6">
          <Trophy className="mx-auto size-14 text-gold" />
          <p className="mt-2 text-sm font-semibold tracking-[0.25em] text-cream/75 uppercase">
            {t.trip.year} {t.trip.name} champions
          </p>
          <h1 className="font-display text-6xl leading-none tracking-wide" style={{ color: team?.color && team.color !== "#1b2a5c" ? team.color : undefined }}>
            {name}
          </h1>
          {champ && <p className="mt-1 text-lg text-cream/90">{champ.total} points</p>}
        </div>
        <div className="h-1 bg-crimson" />
      </section>
      <div className="space-y-5 px-4 py-5">
        <Standings t={t} board={board} myId={null} />
        {today && group && <MyMatches t={t} round={today} group={group} myId={myId!} title="How you did today" />}
        <ArchiveExtras />
        <Link href="/wall" className="flex h-12 items-center justify-between rounded-xl bg-navy px-4 font-semibold text-cream">
          Relive it in the Clubhouse <ChevronRight className="size-5" />
        </Link>
        <Link href="/club/archive" className="flex h-12 items-center justify-between rounded-xl border border-navy/20 bg-white px-4 font-semibold text-navy">
          Trophy room and past years <ChevronRight className="size-5" />
        </Link>
      </div>
    </div>
  );
}

/** Running from the Home Screen? (Needed for sign-in to stick and for notifications on iPhone.) */
function useInstalled(): boolean | null {
  const [installed, setInstalled] = useState<boolean | null>(null);
  useEffect(() => {
    const standalone = window.matchMedia("(display-mode: standalone)").matches || (navigator as Navigator & { standalone?: boolean }).standalone === true;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- only known in the browser
    setInstalled(standalone);
  }, []);
  return installed;
}

/** Random fun stat and archive photo, once club history has loaded. */
function ArchiveExtras() {
  const d = useClubData();
  if (!d) return null;
  return (
    <>
      <FunStatCard d={d} />
      <ArchivePhoto d={d} />
    </>
  );
}

function PreTrip({ t, myId, spectator }: { t: Tournament | null; myId: string | null; spectator: boolean }) {
  const installed = useInstalled();
  const d = useClubData();
  const me = myId && t ? t.golfers.find((g) => g.id === myId) : null;
  const myTeamId = myId && t ? t.members.find((m) => m.golfer_id === myId)?.team_id : null;
  const myTeam = t?.teams.find((x) => x.id === myTeamId);
  const teammates = t && myTeamId ? t.members.filter((m) => m.team_id === myTeamId).map((m) => t.golfers.find((g) => g.id === m.golfer_id)).filter(Boolean) : [];
  const rounds = t?.rounds.length
    ? t.rounds.map((r) => {
        const day = ROUND_DAYS.find((d) => d.day === r.day_number);
        const course = t.courses.find((c) => c.id === r.course_id);
        const tee = t.tees.find((x) => x.id === r.tee_id);
        const myGroup = myId ? t.groups.find((g) => g.round_id === r.id && t.players.some((p) => p.group_id === g.id && p.golfer_id === myId)) : undefined;
        // Until groups are set, show the round's earliest start time.
        const firstTee = t.groups.filter((g) => g.round_id === r.id && g.tee_time).map((g) => g.tee_time!).sort()[0] ?? null;
        return {
          key: r.id,
          day: day?.label ?? "",
          date: r.play_date,
          format: day?.blurb ?? "",
          course: course?.name ?? "Course TBD",
          tees: tee?.name ?? null,
          blurb: course?.blurb ?? null,
          address: course?.address ?? null,
          photos: coursePhotos(course),
          teeTime: myGroup?.tee_time ?? firstTee,
          firstTee: !myGroup?.tee_time && !!firstTee,
        };
      })
    : ACTIVE_TRIP.rounds.map((r) => ({ key: r.day, ...r, date: null, blurb: null, address: null, photos: coursePhotos({ name: r.course }), teeTime: null }));

  return (
    <div>
      <section className="pt-safe relative overflow-hidden bg-navy text-cream">
        <div className="flex flex-col items-center px-5 pt-8 text-center">
          <TiltCrest size={132} />
          <p className="mt-4 text-xs tracking-[0.3em] text-cream/70 uppercase">Est. 2015</p>
          <h1 className="font-display text-5xl leading-none tracking-wide">Gentlemen Hackers</h1>
        </div>
        <TripHero />
        <div className="h-1 bg-crimson" />
      </section>

      <div className="space-y-5 px-4 py-6">
        {d && myId && !spectator ? (
          <MyCard d={d} t={t} myId={myId} />
        ) : (
          myTeam && (
            <Card>
              <div className="flex items-center gap-3">
                <span className="h-12 w-2 rounded-full" style={{ background: myTeam.color }} />
                <div className="min-w-0">
                  <p className="text-sm font-semibold tracking-wider text-crimson uppercase">Your team</p>
                  <p className="font-display text-3xl leading-none text-navy">{teamLabel(myTeam.name)}</p>
                </div>
              </div>
              <div className="mt-3 flex flex-wrap gap-2">
                {teammates.map((g) => (
                  <Link key={g!.id} href={`/golfer/${g!.id}`} className="rounded-full bg-parchment px-3 py-1.5 text-sm font-semibold text-navy">
                    {golferName(g!)}
                  </Link>
                ))}
              </div>
            </Card>
          )
        )}
        {d && (
          <>
            <FunStatCard d={d} />
            <ArchivePhoto d={d} />
          </>
        )}

        {(installed === false || (me && !me.avatar_path)) && (
          <div className="space-y-2">
            <SectionTitle>Get ready</SectionTitle>
            {installed === false && (
              <Card>
                <p className="flex items-center gap-2 font-semibold text-navy">
                  <Smartphone className="size-5" /> Put the app on your Home Screen
                </p>
                <p className="mt-1 text-base text-ink/80">
                  In Safari, tap <Share className="inline size-4 align-text-bottom" /> Share, then <strong>Add to Home Screen</strong>. Open it from there and sign in once. That&apos;s
                  where scoring and score alerts work.
                </p>
              </Card>
            )}
            {me && !me.avatar_path && (
              <Link href="/me" className="block">
                <Card className="flex items-center gap-3">
                  <Camera className="size-5 shrink-0 text-navy" />
                  <span className="flex-1 text-base font-semibold text-navy">Add your photo and tagline</span>
                  <ChevronRight className="size-5 text-navy/50" />
                </Card>
              </Link>
            )}
          </div>
        )}
        {installed && <PushCard hideWhenOn />}

        <div className="space-y-2">
          <SectionTitle>The weekend</SectionTitle>
          {rounds.map((r) => (
            <WeekendCourse key={r.key} r={r} />
          ))}
          <Link href="/trip" className="flex h-12 items-center justify-between rounded-xl border border-navy/20 bg-white px-4 font-semibold text-navy">
            <span className="flex items-center gap-2">
              <Clock className="size-5" /> Schedule, lodging and rules
            </span>
            <ChevronRight className="size-5" />
          </Link>
        </div>
      </div>
      <ChecklistCard />
    </div>
  );
}
