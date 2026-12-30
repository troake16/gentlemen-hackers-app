"use client";

import Link from "next/link";
import { luminance } from "@/lib/color";
import { ChevronRight, Trophy } from "lucide-react";
import { MyMatches, Standings } from "@/app/_home/boards";
import { ArchivePhoto, FunStatCard } from "@/components/home-extras";
import { LatestArticle } from "@/components/latest-article";
import { type Round, teamLabel } from "@/lib/db";
import { useClubData } from "@/lib/history";
import type { LiveBoard, Tournament } from "@/lib/live";

/** `today` is set on the final day itself, when my own matches are still news. */
export function PostTrip({ t, board, today, myId }: { t: Tournament; board: LiveBoard; today: Round | null; myId: string | null }) {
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
          <h1 className="font-display text-6xl leading-none tracking-wide" style={{ color: team?.color && luminance(team.color) > 0.15 ? team.color : undefined }}>
            {name}
          </h1>
          {champ && <p className="mt-1 text-lg text-cream/90">{champ.total} points</p>}
        </div>
        <div className="h-1 bg-crimson" />
      </section>
      <div className="space-y-5 px-4 py-5">
        <Standings t={t} board={board} myId={null} />
        {today && group && <MyMatches t={t} round={today} group={group} myId={myId!} title="How you did today" />}
        <LatestArticle />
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
