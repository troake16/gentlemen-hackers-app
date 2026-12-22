"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { ChevronRight, CloudOff, Loader2 } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { scrollAppToTop } from "@/lib/app-scroll";
import { ROUND_DAYS, shortName } from "@/lib/db";
import { useTournament } from "@/lib/live";
import { clock, currentTime, localDay } from "@/lib/today";
import { useMe } from "@/lib/use-me";
import { GroupScorer, mergeScores } from "./group-scorer";

const Header = () => <PageHeader title="Enter Scores" subtitle="Gross strokes, hole by hole" />;

export function ScoreEntry() {
  const me = useMe();
  const params = useSearchParams();
  const { t, setT, offlineSince } = useTournament();
  const [picked, setPicked] = useState<string | null>(params.get("group"));
  const [showList, setShowList] = useState(false);

  const myGroups = useMemo(() => {
    if (!t || !me?.golfer) return [];
    const mine = new Set(t.players.filter((p) => p.golfer_id === me.golfer!.id).map((p) => p.group_id));
    // Tee times without players yet have nothing to score.
    const filled = new Set(t.players.map((p) => p.group_id));
    return t.groups.filter((g) => filled.has(g.id) && (me.golfer!.role === "admin" || mine.has(g.id)));
  }, [t, me]);

  /** During a round, go straight to my group for today. */
  const todaysGroup = useMemo(() => {
    if (!t || !me?.golfer) return null;
    const today = t.rounds.find((r) => r.play_date === localDay(currentTime()) && !r.locked);
    if (!today) return null;
    const mine = new Set(t.players.filter((p) => p.golfer_id === me.golfer!.id).map((p) => p.group_id));
    return t.groups.find((g) => g.round_id === today.id && mine.has(g.id))?.id ?? null;
  }, [t, me]);

  if (t === undefined || me === undefined) {
    return (
      <>
        <Header />
        <p className="flex justify-center py-10 text-ink/50">
          <Loader2 className="size-6 animate-spin" />
        </p>
      </>
    );
  }
  if (!t)
    return (
      <>
        <Header />
        <p className="px-5 py-8 text-center text-ink/70">No active trip.</p>
      </>
    );

  if (me?.golfer?.role === "spectator") {
    return (
      <>
      <Header />
      <div className="px-5 py-8 text-center text-ink/70">
        <p>Scoring is for the players. You can follow every match live on the leaderboard.</p>
        <Link href="/leaderboard" className="mt-4 inline-flex items-center gap-1 rounded-xl bg-navy px-4 py-3 font-semibold text-cream">
          Live leaderboard <ChevronRight className="size-5" />
        </Link>
      </div>
      </>
    );
  }

  const groupId = picked ?? (showList ? null : todaysGroup);
  const group = t.groups.find((g) => g.id === groupId);
  const offline = offlineSince !== null && (
    <p className="mx-4 mt-3 flex items-center gap-2 rounded-lg bg-gold/25 px-3 py-2 text-sm font-medium text-ink">
      <CloudOff className="size-4 shrink-0" /> No signal. Showing scores from {clock(new Date(offlineSince).toISOString())}. New scores save on your phone.
    </p>
  );

  if (group) {
    const round = t.rounds.find((r) => r.id === group.round_id)!;
    return (
      <GroupScorer
          key={group.id}
          banner={offline}
          t={t}
          round={round}
          group={group}
          onBack={() => {
            setPicked(null);
            setShowList(true);
            scrollAppToTop();
          }}
          onLocalSave={(rows) => setT((prev) => (prev ? mergeScores(prev, rows) : prev))}
          onLocalClear={(h) => setT((prev) => (prev ? { ...prev, scores: prev.scores.filter((s) => !(s.group_id === group.id && s.hole === h)) } : prev))}
        />
    );
  }

  return (
    <>
    <Header />
    <div className="space-y-4 px-4 py-5">
      {offline}
      {myGroups.length === 0 && <p className="text-center text-ink/70">You&apos;re not in a group yet. Tee times show up here once the admin sets them.</p>}
      {t.rounds.map((r) => {
        const groups = myGroups.filter((g) => g.round_id === r.id);
        if (!groups.length) return null;
        const day = ROUND_DAYS.find((d) => d.day === r.day_number);
        return (
          <div key={r.id}>
            <p className="mb-1.5 text-sm font-semibold tracking-wider text-crimson uppercase">
              {day?.label} · {day?.blurb}
              {r.locked && " · Locked"}
            </p>
            <div className="space-y-2">
              {groups.map((g) => {
                const names = t.players
                  .filter((p) => p.group_id === g.id)
                  .map((p) => t.golfers.find((x) => x.id === p.golfer_id))
                  .filter(Boolean)
                  .map((x) => shortName(x!, t.golfers))
                  .join(", ");
                const holesIn = new Set(t.scores.filter((s) => s.group_id === g.id).map((s) => s.hole)).size;
                return (
                  <button key={g.id} onClick={() => setPicked(g.id)} className="flex w-full items-center gap-3 rounded-xl border border-navy/10 bg-white p-4 text-left shadow-sm">
                    <div className="min-w-0 flex-1">
                      <p className="font-semibold text-navy">
                        {g.name}
                        {g.tee_time && <span className="font-normal text-ink/60"> · {clock(g.tee_time)}</span>}
                      </p>
                      <p className="truncate text-sm text-ink/70">{names}</p>
                    </div>
                    <span className="text-sm font-medium text-ink/70">{holesIn ? `Thru ${holesIn}` : ""}</span>
                    <ChevronRight className="size-5 text-navy/50" />
                  </button>
                );
              })}
            </div>
          </div>
        );
      })}
    </div>
    </>
  );
}
