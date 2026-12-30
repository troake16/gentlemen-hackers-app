"use client";

import Image from "next/image";
import Link from "next/link";
import { ChevronRight, Radio } from "lucide-react";
import { MyMatches, Standings, TodayBoard } from "@/app/_home/boards";
import { PostTrip } from "@/app/_home/post-trip";
import { PreTrip } from "@/app/_home/pre-trip";
import { RoundCard, ScoreBar } from "@/app/_home/round-card";
import { LatestArticle } from "@/components/latest-article";
import { type Round, ROUND_DAYS } from "@/lib/db";
import { roundComplete, type Tournament, tripDecided, useTournament } from "@/lib/live";
import { tripPhase } from "@/lib/phase";
import { localDay, useNow } from "@/lib/today";
import { tripLogo } from "@/lib/trip-logo";
import { useMe } from "@/lib/use-me";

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
        <LatestArticle />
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
