"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Camera, ChevronRight, Clock, Flag, MapPin, Share, Smartphone } from "lucide-react";
import { Card, SectionTitle } from "@/app/_home/ui";
import { ChecklistCard } from "@/components/checklist-card";
import { CoursePhotos } from "@/components/course-photos";
import { ArchivePhoto, FunStatCard, MyCard } from "@/components/home-extras";
import { LatestArticle } from "@/components/latest-article";
import { PushCard } from "@/components/push-card";
import { TiltCrest } from "@/components/tilt-crest";
import { TripHero } from "@/components/trip-hero";
import { type CoursePhoto, golferName, ROUND_DAYS, teamLabel } from "@/lib/db";
import { formatDate, mapLinks } from "@/lib/format";
import { useClubData } from "@/lib/history";
import type { Tournament } from "@/lib/live";
import { coursePhotos } from "@/lib/storage";
import { clock } from "@/lib/today";
import { SUPABASE_ENABLED } from "@/lib/supabase/env";
import { DEMO_TRIP } from "@/lib/trip";

function WeekendCourse({
  r,
  tripName,
}: {
  tripName: string | undefined;
  r: { day: string; date: string | null; format: string; course: string; tees: string | null; blurb: string | null; address: string | null; photos: CoursePhoto[]; teeTime: string | null; firstTee?: boolean };
}) {
  const when = r.date ? `${r.day} · ${formatDate(r.date, { month: "long", day: "numeric" })}` : r.day;
  const m = mapLinks(r.address || tripName ? `${r.course}, ${tripName}` : r.course);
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

export function PreTrip({ t, myId, spectator }: { t: Tournament | null; myId: string | null; spectator: boolean }) {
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
    : SUPABASE_ENABLED
      ? []
      : DEMO_TRIP.rounds.map((r) => ({ key: r.day, ...r, date: null, blurb: null, address: null, photos: coursePhotos({ name: r.course }), teeTime: null }));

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
        <LatestArticle />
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
            <WeekendCourse key={r.key} r={r} tripName={t?.trip.name} />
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
