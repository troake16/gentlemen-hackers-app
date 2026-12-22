"use client";

import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { Card, SectionTitle } from "@/app/_home/ui";
import { TeamLogo } from "@/components/team-logo";
import { textOn } from "@/lib/color";
import { type Group, type Round, shortName, teamLabel } from "@/lib/db";
import { toPar } from "@/lib/format";
import { type LiveBoard, scoreBook, toMiniMatch, type Tournament } from "@/lib/live";
import { FORMAT_LABEL, resolveSideCards, scoreMiniMatch, type Segment } from "@/lib/scoring";

/** Every group's live score in today's round: team to par on Friday, the match each group is on Saturday and Sunday. */
export function TodayBoard({ t, board, round, myGroupId }: { t: Tournament; board: LiveBoard; round: Round; myGroupId: string | null }) {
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

/** My mini-matches today with live status, the current one highlighted. */
export function MyMatches({ t, round, group, myId, title }: { t: Tournament; round: Round; group: Group; myId: string; title: string }) {
  const book = scoreBook(t.scores.filter((s) => s.group_id === group.id));
  const last = (id: string) => shortName(t.golfers.find((g) => g.id === id), t.golfers);
  const team = (id: string) => t.teams.find((x) => x.id === id);

  if (round.format === "team_scramble") {
    const teamId = t.players.find((p) => p.group_id === group.id)?.team_id;
    const card = teamId ? book.team[teamId] : undefined;
    const par = t.tees.find((x) => x.id === (group.tee_id ?? round.tee_id))?.par ?? [];
    const diffs = (card ?? []).map((s, i) => (s === null || !par[i] ? null : s - par[i])).filter((d): d is number => d !== null);
    if (!diffs.length) return null;
    const total = diffs.reduce((a, b) => a + b, 0);
    return (
      <Card>
        <SectionTitle>{title}</SectionTitle>
        <p className="mt-1 text-lg">
          {teamLabel(team(teamId!)?.name)}: <strong>{total === 0 ? "Even" : toPar(total)}</strong> thru {diffs.length}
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
export function Standings({ t, board, myId }: { t: Tournament; board: LiveBoard; myId: string | null }) {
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
