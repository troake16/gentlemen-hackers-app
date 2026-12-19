"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { Camera, ChevronRight, Clock, Flame, Shuffle } from "lucide-react";
import { Avatar } from "@/components/avatar";
import { golferName, ROUND_DAYS, teamLabel } from "@/lib/db";
import { easternDay, funStats, statOfTheDay } from "@/lib/fun-stats";
import { golferHistory, recText, type ClubData } from "@/lib/history";
import type { Tournament } from "@/lib/live";
import { getSupabase } from "@/lib/supabase/client";
import { clock, useNow } from "@/lib/today";

interface PhotoRow {
  id: string;
  trip_id: string;
  path: string;
  thumb_path: string | null;
  posted_by: string | null;
}

const cardClass = "rounded-xl border border-navy/10 bg-white shadow-sm";

/** One random trip photo from the archive galleries, new each visit. Tap to open that trip. */
export function ArchivePhoto({ d }: { d: ClubData }) {
  const [photos, setPhotos] = useState<PhotoRow[] | undefined>(undefined);
  const [pick, setPick] = useState<PhotoRow | null>(null);
  const [url, setUrl] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const { data } = await getSupabase().from("photos").select("id, trip_id, path, thumb_path, posted_by").not("trip_id", "is", null);
      if (cancelled) return;
      const list = (data as PhotoRow[] | null) ?? [];
      setPhotos(list);
      setPick(list.length ? list[Math.floor(Math.random() * list.length)] : null);
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!pick) return;
    let cancelled = false;
    (async () => {
      const { data } = await getSupabase().storage.from("photos").createSignedUrl(pick.path, 60 * 60);
      if (!cancelled) setUrl(data?.signedUrl ?? null);
    })();
    return () => {
      cancelled = true;
    };
  }, [pick]);

  if (photos === undefined) return <div className={`${cardClass} aspect-[4/3] animate-pulse bg-parchment`} />;

  if (!pick) {
    return (
      <Link href="/club/archive" className={`${cardClass} flex items-center gap-3 p-4`}>
        <Camera className="size-6 shrink-0 text-navy" />
        <span className="min-w-0 flex-1">
          <span className="block text-base font-semibold text-navy">No trip photos yet</span>
          <span className="block text-sm text-ink/70">Add yours to any past trip in the Archive and they&apos;ll show up here.</span>
        </span>
        <ChevronRight className="size-5 shrink-0 text-navy/50" />
      </Link>
    );
  }

  const trip = d.trips.find((t) => t.id === pick.trip_id);
  const by = d.golfers.find((g) => g.id === pick.posted_by);
  const shuffle = () => {
    const pool = photos.length > 1 ? photos.filter((p) => p.id !== pick.id) : photos;
    setUrl(null);
    setPick(pool[Math.floor(Math.random() * pool.length)]);
  };

  return (
    <div className={`${cardClass} relative overflow-hidden`}>
      <Link href={trip ? `/club/${trip.year}` : "/club/archive"} className="block">
        <div className="aspect-[4/3] bg-parchment">
          {url && (
            // eslint-disable-next-line @next/next/no-img-element -- signed Storage URL
            <img src={url} alt={trip ? `${trip.year} trip photo` : "Trip photo"} className="size-full object-cover" />
          )}
        </div>
        <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/75 to-transparent px-4 pt-10 pb-3 text-cream">
          <p className="text-xs font-semibold tracking-[0.2em] text-cream/80 uppercase">From the archive</p>
          <p className="font-display text-2xl leading-none">
            {trip?.year ?? ""} {trip?.name && trip.name !== String(trip.year) ? `· ${trip.name}` : ""}
          </p>
          {by && <p className="text-sm text-cream/85">Posted by {golferName(by)}</p>}
        </div>
      </Link>
      {photos.length > 1 && (
        <button
          type="button"
          onClick={shuffle}
          aria-label="Show another photo"
          className="absolute top-2 right-2 flex size-10 items-center justify-center rounded-full bg-black/45 text-cream"
        >
          <Shuffle className="size-5" />
        </button>
      )}
    </div>
  );
}

/** Stat of the day: one true stat from the archive, the same for everyone that day. */
export function FunStatCard({ d }: { d: ClubData }) {
  const now = useNow();
  const stats = useMemo(() => funStats(d), [d]);
  const stat = now === null ? null : statOfTheDay(stats, easternDay(now));
  if (!stat) return null;

  return (
    <div className={`${cardClass} flex items-start gap-3 border-l-4 border-l-crimson p-4`}>
      <Flame className="mt-0.5 size-5 shrink-0 text-crimson" />
      <div className="min-w-0 flex-1">
        <p className="text-xs font-semibold tracking-wider text-crimson uppercase">Stat of the day · {stat.tag}</p>
        {stat.href ? (
          <Link href={stat.href} className="text-base font-semibold text-navy">
            {stat.text}
          </Link>
        ) : (
          <p className="text-base font-semibold text-navy">{stat.text}</p>
        )}
      </div>
    </div>
  );
}

/** "You" card: trips, titles, career record, this year's team and next tee time. */
export function MyCard({ d, t, myId }: { d: ClubData; t: Tournament | null; myId: string }) {
  const now = useNow() ?? 0;
  const g = d.golfers.find((x) => x.id === myId);
  if (!g) return null;
  const h = golferHistory(d, myId);
  const activeYears = new Set(d.trips.filter((x) => x.is_active).map((x) => x.year));
  const trips = h.years.filter((y) => !activeYears.has(y.year)).length;
  const titles = h.trophies.filter((x) => x.kind === "champion").map((x) => x.year);
  const mvps = new Set(h.trophies.filter((x) => x.kind === "mvp" || x.kind === "co_mvp").map((x) => x.year)).size;

  const myTeamId = t?.members.find((m) => m.golfer_id === myId)?.team_id;
  const team = t?.teams.find((x) => x.id === myTeamId);
  const teammates = t && myTeamId ? t.members.filter((m) => m.team_id === myTeamId && m.golfer_id !== myId).map((m) => t.golfers.find((x) => x.id === m.golfer_id)).filter(Boolean) : [];

  const myGroups = t ? t.groups.filter((gr) => gr.tee_time && new Date(gr.tee_time).getTime() > now && t.players.some((p) => p.group_id === gr.id && p.golfer_id === myId)) : [];
  const next = myGroups.sort((a, b) => a.tee_time!.localeCompare(b.tee_time!))[0];
  const nextDay = next ? ROUND_DAYS.find((x) => x.day === t!.rounds.find((r) => r.id === next.round_id)?.day_number) : null;
  // Within the coming week the weekday is enough ("Friday 1:00 PM"); further out add the date ("Friday 4/9 1:00 PM").
  const nextDate = next && new Date(next.tee_time!).getTime() - now >= 6 * 86_400_000 ? new Date(next.tee_time!).toLocaleDateString([], { month: "numeric", day: "numeric" }) : null;

  return (
    <div className={`${cardClass} p-4`}>
      <Link href={`/golfer/${g.id}`} className="flex items-center gap-3">
        <Avatar golfer={g} size={52} ring={team?.color} />
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold tracking-wider text-crimson uppercase">{team ? `${t!.trip.year} · ${teamLabel(team.name)}` : "Your career"}</p>
          <p className="truncate font-display text-3xl leading-none text-navy">{golferName(g)}</p>
        </div>
        <ChevronRight className="size-5 shrink-0 text-navy/50" />
      </Link>
      <div className="mt-3 grid grid-cols-4 divide-x divide-navy/10 rounded-lg bg-parchment py-2 text-center">
        <Mini label="Trips" value={String(trips)} />
        <Mini label="Titles" value={String(titles.length)} />
        <Mini label="MVPs" value={String(mvps)} />
        <Mini label="Record" value={h.career.w + h.career.l + h.career.h ? recText(h.career) : "–"} />
      </div>
      {titles.length > 0 && <p className="mt-2 text-sm text-ink/70">Champion {titles.join(", ")}</p>}
      {teammates.length > 0 && (
        <div className="mt-3 flex flex-wrap gap-2">
          {teammates.map((x) => (
            <Link key={x!.id} href={`/golfer/${x!.id}`} className="rounded-full px-3 py-1.5 text-sm font-semibold text-navy" style={{ background: `${team?.color ?? "#1b2a5c"}1f` }}>
              {golferName(x!)}
            </Link>
          ))}
        </div>
      )}
      {next && (
        <p className="mt-3 flex items-center gap-2 text-base font-semibold text-navy">
          <Clock className="size-5" /> Next tee time: {[nextDay?.label, nextDate, clock(next.tee_time!)].filter(Boolean).join(" ")}
        </p>
      )}
    </div>
  );
}

function Mini({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-0 px-1">
      <p className="truncate font-display text-2xl leading-none text-navy">{value}</p>
      <p className="text-xs font-semibold tracking-wider text-ink/60 uppercase">{label}</p>
    </div>
  );
}
