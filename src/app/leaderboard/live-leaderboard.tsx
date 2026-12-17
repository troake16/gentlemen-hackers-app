"use client";

import { useState } from "react";
import Link from "next/link";
import { Loader2, PencilLine, Radio } from "lucide-react";
import { HoleStrip } from "@/components/hole-strip";
import { WhatItTakes } from "@/components/what-it-takes";
import { golferName, shortName } from "@/lib/db";
import { computeBoard, useTournament, type Tournament } from "@/lib/live";
import { FORMAT_LABEL, type Segment } from "@/lib/scoring";

const fmt = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(1));
const toPar = (n: number) => (n === 0 ? "E" : n > 0 ? `+${n}` : String(n));
type Tab = "friday" | "saturday" | "sunday" | "players";

export function LiveLeaderboard() {
  const { t, board } = useTournament();
  const [tab, setTab] = useState<Tab>("friday");
  const [segment, setSegment] = useState<Segment>(1);

  if (t === undefined) {
    return (
      <p className="flex justify-center py-10 text-ink/50">
        <Loader2 className="size-6 animate-spin" />
      </p>
    );
  }
  if (!t || !board) return <p className="px-5 py-8 text-center text-ink/60">No active trip.</p>;

  const team = (id: string) => t.teams.find((x) => x.id === id);
  const live = t.rounds.some((r) => r.status === "live");

  return (
    <div className="space-y-5 px-4 py-5">
      <div className="flex items-center justify-between">
        <span className={`flex items-center gap-1 text-xs font-semibold ${live ? "text-crimson" : "text-ink/40"}`}>
          <Radio className={`size-4 ${live ? "animate-pulse" : ""}`} /> {live ? "LIVE" : "Updates automatically"}
        </span>
        <Link href="/score" className="flex items-center gap-1 rounded-lg bg-crimson px-3 py-2 text-sm font-semibold text-cream">
          <PencilLine className="size-4" /> Enter scores
        </Link>
      </div>

      <div className="overflow-hidden rounded-xl border border-navy/10 bg-white shadow-sm">
        <div className="grid grid-cols-[2rem_1fr_repeat(3,2.1rem)_3rem] items-center gap-1 bg-parchment px-3 py-2 text-[11px] font-semibold tracking-wider text-navy/70 uppercase">
          <span>Pos</span>
          <span>Team</span>
          <span className="text-center">Fri</span>
          <span className="text-center">Sat</span>
          <span className="text-center">Sun</span>
          <span className="text-right">Tot</span>
        </div>
        {board.standings.map((s) => {
          const tm = team(s.teamId);
          const r = s.matchRecord;
          return (
            <div key={s.teamId} className="grid grid-cols-[2rem_1fr_repeat(3,2.1rem)_3rem] items-center gap-1 border-t border-navy/5 px-3 py-3">
              <span className="font-display text-2xl text-navy">{s.tied ? `T${s.position}` : s.position}</span>
              <span className="min-w-0">
                <span className="flex items-center gap-2">
                  <span className="size-3 shrink-0 rounded-full" style={{ background: tm?.color }} />
                  <span className="truncate font-semibold">{tm?.name}</span>
                </span>
                <span className="block pl-5 text-[10px] text-ink/50">
                  {r.wins}-{r.losses}-{r.halves} · {s.holesWon} holes won
                </span>
              </span>
              <span className="text-center tabular-nums">{fmt(s.points.friday)}</span>
              <span className="text-center tabular-nums">{fmt(s.points.saturday)}</span>
              <span className="text-center tabular-nums">{fmt(s.points.sunday)}</span>
              <span className="text-right">
                <span className="font-display text-2xl text-crimson tabular-nums">{fmt(s.total)}</span>
                {s.projectedTotal !== s.total && <span className="block text-[10px] text-ink/50">proj {fmt(s.projectedTotal)}</span>}
              </span>
              <WhatItTakes
                className="col-span-5 col-start-2 -mt-1"
                scenario={board.scenarios.find((x) => x.teamId === s.teamId)}
                teamName={(id) => team(id)?.name ?? "the leader"}
              />
            </div>
          );
        })}
      </div>
      <p className="-mt-3 px-1 text-xs text-ink/50">Tie-breakers: Saturday/Sunday match record, then holes won. &quot;proj&quot; = if matches ended now.</p>

      <div className="grid grid-cols-4 rounded-lg bg-parchment p-1 text-sm font-semibold">
        {(["friday", "saturday", "sunday", "players"] as Tab[]).map((x) => (
          <button key={x} onClick={() => setTab(x)} className={`rounded-md py-1.5 capitalize ${tab === x ? "bg-white text-navy shadow-sm" : "text-ink/50"}`}>
            {x === "players" ? "Players" : x.slice(0, 3)}
          </button>
        ))}
      </div>

      {tab === "friday" && <FridayBoard t={t} board={board} />}
      {tab === "sunday" && (
        <div className="grid grid-cols-3 gap-1 text-xs font-semibold">
          {([1, 2, 3] as Segment[]).map((sg) => (
            <button key={sg} onClick={() => setSegment(sg)} className={`rounded-md py-1.5 ${segment === sg ? "bg-navy text-cream" : "bg-white text-ink/50"}`}>
              {["First", "Second", "Third"][sg - 1]} 6
            </button>
          ))}
        </div>
      )}
      {(tab === "saturday" || tab === "sunday") && (
        <div className="space-y-2">
          {board.matches
            .filter((m) => m.day === tab && (tab === "saturday" || m.match.segment === segment))
            .sort((a, b) => a.groupId.localeCompare(b.groupId) || a.match.segment - b.match.segment)
            .map(({ match, result }) => {
              const a = team(match.sideA.teamId);
              const b = team(match.sideB.teamId);
              const nm = (ids: string[]) => ids.map((id) => shortName(t.golfers.find((g) => g.id === id), t.golfers)).join(" & ");
              const leader = result.margin > 0 ? { t: a, n: nm(match.sideA.golferIds) } : result.margin < 0 ? { t: b, n: nm(match.sideB.golferIds) } : null;
              return (
                <div key={match.id} className="rounded-xl border border-navy/10 bg-white p-3 shadow-sm">
                  <p className="text-[11px] font-semibold tracking-wider text-crimson uppercase">
                    Holes {(match.segment - 1) * 6 + 1}–{match.segment * 6} · {FORMAT_LABEL[match.format]}
                  </p>
                  <p className="mt-0.5 text-sm font-semibold">
                    <span style={{ color: a?.color }}>●</span> {nm(match.sideA.golferIds)} <span className="text-ink/40">vs</span>{" "}
                    <span style={{ color: b?.color }}>●</span> {nm(match.sideB.golferIds)}
                  </p>
                  <div className="mt-1.5 flex flex-wrap items-center justify-between gap-x-2 gap-y-1.5">
                    <HoleStrip holes={result.holes} colorA={a?.color ?? "#999"} colorB={b?.color ?? "#999"} />
                    <span className="max-w-full rounded-full px-2 py-0.5 text-xs font-semibold text-cream" style={{ background: leader?.t?.color ?? "#6b7280" }}>
                      {leader ? `${leader.n} ` : ""}
                      {result.status}
                    </span>
                  </div>
                </div>
              );
            })}
          {!board.matches.some((m) => m.day === tab) && <p className="text-center text-sm text-ink/50">Matchups haven&apos;t been set yet.</p>}
        </div>
      )}
      {tab === "players" && (
        <div className="overflow-hidden rounded-xl border border-navy/10 bg-white shadow-sm">
          {board.golferStandings.length === 0 && <p className="p-4 text-center text-sm text-ink/50">Player stats start with Saturday&apos;s matches.</p>}
          {board.golferStandings.map((g, i) => {
            const golfer = t.golfers.find((x) => x.id === g.golferId);
            return (
              <div key={g.golferId} className="flex items-center gap-3 border-t border-navy/5 px-3 py-2 first:border-0">
                <span className="w-5 text-sm text-ink/50">{i + 1}</span>
                <span className="size-2.5 rounded-full" style={{ background: team(g.teamId)?.color }} />
                <span className="flex-1 font-semibold">{golfer ? golferName(golfer) : ""}</span>
                <span className="text-xs text-ink/50">
                  {g.record.wins}-{g.record.losses}-{g.record.halves}
                </span>
                <span className="w-8 text-right font-display text-xl text-crimson">{fmt(g.points)}</span>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

function FridayBoard({ t, board }: { t: Tournament; board: ReturnType<typeof computeBoard> }) {
  if (!board.friday) return <p className="text-center text-sm text-ink/50">Friday groups haven&apos;t been set yet.</p>;
  return (
    <div className="overflow-hidden rounded-xl border border-navy/10 bg-white shadow-sm">
      {board.friday.standings.map((s) => {
        const tm = t.teams.find((x) => x.id === s.teamId);
        return (
          <div key={s.teamId} className="flex items-center gap-3 border-t border-navy/5 px-3 py-3 first:border-0">
            <span className="w-7 font-display text-2xl text-navy">{s.tied ? `T${s.position}` : s.position}</span>
            <span className="size-3 rounded-full" style={{ background: tm?.color }} />
            <span className="flex-1 font-semibold">{tm?.name}</span>
            <span className="text-right">
              <span className="font-display text-2xl">{s.holesPlayed ? toPar(s.toPar) : "–"}</span>
              <span className="block text-[10px] text-ink/50">{s.holesPlayed === 18 ? "F" : s.holesPlayed ? `Thru ${s.holesPlayed}` : "Not started"}</span>
            </span>
            <span className="w-10 text-right text-sm font-semibold text-crimson">{fmt(s.points)} pts</span>
          </div>
        );
      })}
    </div>
  );
}
