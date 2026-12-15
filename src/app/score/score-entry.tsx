"use client";

import { useEffect, useMemo, useState } from "react";
import { ChevronLeft, ChevronRight, CloudOff, Eraser, Loader2, Lock, Minus, Plus } from "lucide-react";
import { HoleStrip } from "@/components/hole-strip";
import { golferName, ROUND_DAYS, type Group, type Round } from "@/lib/db";
import { postScoreUpdates } from "@/lib/auto-posts";
import { parFor, scoreBook, toMiniMatch, useTournament, type Tournament } from "@/lib/live";
import { clearHole, flushQueue, pendingCount, saveScores, type ScoreWrite } from "@/lib/score-queue";
import { FORMAT_LABEL, FORMAT_SCORING, resolveSideCards, SATURDAY_FORMATS, scoreMiniMatch, sideKey, type Segment } from "@/lib/scoring";
import { useMe } from "@/lib/use-me";

interface Subject {
  key: string;
  label: string;
  color: string;
  golfer_id: string | null;
  side_key: string | null;
}

const segmentOf = (hole: number) => Math.ceil(hole / 6) as Segment;

/** Who/what gets a score on this hole, based on the round's format. */
function subjectsFor(t: Tournament, round: Round, group: Group, hole: number): Subject[] {
  const color = (teamId: string) => t.teams.find((x) => x.id === teamId)?.color ?? "#999";
  const name = (id: string) => {
    const g = t.golfers.find((x) => x.id === id);
    return g ? golferName(g) : "";
  };
  const players = t.players.filter((p) => p.group_id === group.id);

  if (round.format === "team_scramble") {
    const teamId = players[0]?.team_id;
    if (!teamId) return [];
    return [{ key: teamId, label: t.teams.find((x) => x.id === teamId)?.name ?? "Team", color: color(teamId), golfer_id: null, side_key: teamId }];
  }

  if (round.format === "pairs_rotation") {
    const format = SATURDAY_FORMATS[segmentOf(hole)];
    const match = t.matches.find((m) => m.group_id === group.id && m.segment === segmentOf(hole));
    if (!match) return [];
    const sides = [toMiniMatch(match).sideA, toMiniMatch(match).sideB];
    if (FORMAT_SCORING[format] === "team") {
      return sides.map((s) => ({
        key: sideKey(s),
        label: s.golferIds.map(name).join(" & "),
        color: color(s.teamId),
        golfer_id: null,
        side_key: sideKey(s),
      }));
    }
    return sides.flatMap((s) => s.golferIds.map((g) => ({ key: g, label: name(g), color: color(s.teamId), golfer_id: g, side_key: null })));
  }

  return [...players]
    .sort((a, b) => (a.seed ?? 0) - (b.seed ?? 0))
    .map((p) => ({ key: p.golfer_id, label: name(p.golfer_id), color: color(p.team_id), golfer_id: p.golfer_id, side_key: null }));
}

export function ScoreEntry() {
  const me = useMe();
  const { t, setT } = useTournament();
  const [groupId, setGroupId] = useState<string | null>(null);

  const myGroups = useMemo(() => {
    if (!t || !me?.golfer) return [];
    const mine = new Set(t.players.filter((p) => p.golfer_id === me.golfer!.id).map((p) => p.group_id));
    return t.groups.filter((g) => me.golfer!.role === "admin" || mine.has(g.id));
  }, [t, me]);

  if (t === undefined || me === undefined) {
    return (
      <p className="flex justify-center py-10 text-ink/50">
        <Loader2 className="size-6 animate-spin" />
      </p>
    );
  }
  if (!t) return <p className="px-5 py-8 text-center text-ink/60">No active trip.</p>;

  const group = t.groups.find((g) => g.id === groupId);
  if (group) {
    const round = t.rounds.find((r) => r.id === group.round_id)!;
    return <GroupScorer t={t} round={round} group={group} onBack={() => setGroupId(null)} onLocalSave={(rows) => setT((prev) => (prev ? mergeScores(prev, rows) : prev))}
        onLocalClear={(h) => setT((prev) => (prev ? { ...prev, scores: prev.scores.filter((s) => !(s.group_id === group.id && s.hole === h)) } : prev))}
      />;
  }

  return (
    <div className="space-y-3 px-4 py-5">
      {myGroups.length === 0 && <p className="text-center text-ink/60">You&apos;re not in a group yet. Tee times show up here once the admin sets them.</p>}
      {t.rounds.map((r) => {
        const groups = myGroups.filter((g) => g.round_id === r.id);
        if (!groups.length) return null;
        const day = ROUND_DAYS.find((d) => d.day === r.day_number);
        return (
          <div key={r.id}>
            <p className="mb-1 text-xs font-semibold tracking-wider text-crimson uppercase">
              {day?.label} · {day?.blurb}
              {r.locked && " · Locked"}
            </p>
            <div className="space-y-2">
              {groups.map((g) => {
                const names = t.players
                  .filter((p) => p.group_id === g.id)
                  .map((p) => t.golfers.find((x) => x.id === p.golfer_id))
                  .filter(Boolean)
                  .map((x) => x!.last_name)
                  .join(", ");
                const holesIn = new Set(t.scores.filter((s) => s.group_id === g.id).map((s) => s.hole)).size;
                return (
                  <button key={g.id} onClick={() => setGroupId(g.id)} className="flex w-full items-center gap-3 rounded-xl border border-navy/10 bg-white p-4 text-left shadow-sm">
                    <div className="min-w-0 flex-1">
                      <p className="font-semibold text-navy">
                        {g.name}
                        {g.tee_time && <span className="font-normal text-ink/50"> · {new Date(g.tee_time).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}</span>}
                      </p>
                      <p className="truncate text-sm text-ink/60">{names}</p>
                    </div>
                    <span className="text-xs text-ink/50">{holesIn ? `Thru ${holesIn}` : ""}</span>
                    <ChevronRight className="size-5 text-navy/40" />
                  </button>
                );
              })}
            </div>
          </div>
        );
      })}
    </div>
  );
}

function mergeScores(t: Tournament, rows: ScoreWrite[]): Tournament {
  const key = (r: { group_id: string; hole: number; golfer_id: string | null; side_key: string | null }) => `${r.group_id}|${r.hole}|${r.golfer_id ?? r.side_key}`;
  const incoming = new Map(rows.map((r) => [key(r), r]));
  const kept = t.scores.filter((s) => !incoming.has(key(s)));
  const added = rows.map((r) => ({ ...r, id: `local-${key(r)}`, updated_at: new Date().toISOString() }));
  return { ...t, scores: [...kept, ...added] };
}

function GroupScorer({
  t,
  round,
  group,
  onBack,
  onLocalSave,
  onLocalClear,
}: {
  t: Tournament;
  round: Round;
  group: Group;
  onBack: () => void;
  onLocalSave: (rows: ScoreWrite[]) => void;
  onLocalClear: (hole: number) => void;
}) {
  const me = useMe();
  const rows = t.scores.filter((s) => s.group_id === group.id);
  const book = scoreBook(rows);
  const par = parFor(t, round, group);
  const firstOpen = Array.from({ length: 18 }, (_, i) => i + 1).find((h) => !rows.some((r) => r.hole === h)) ?? 18;
  const [hole, setHole] = useState(firstOpen);
  const [draft, setDraft] = useState<Record<string, number>>({});
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const [queued, setQueued] = useState(0);
  const [confirmClear, setConfirmClear] = useState(false);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- read local queue once
    setQueued(pendingCount());
    const flush = async () => setQueued(await flushQueue());
    flush();
    window.addEventListener("online", flush);
    return () => window.removeEventListener("online", flush);
  }, []);

  const subjects = subjectsFor(t, round, group, hole);
  const saved = (s: Subject) => (s.golfer_id ? book.golfer[s.golfer_id] : book.team[s.side_key!])?.[hole - 1] ?? null;
  const value = (s: Subject) => draft[s.key] ?? saved(s) ?? par[hole - 1];
  const bump = (s: Subject, d: number) => setDraft((x) => ({ ...x, [s.key]: Math.min(15, Math.max(1, value(s) + d)) }));

  const matches = t.matches.filter((m) => m.group_id === group.id).sort((a, b) => a.segment - b.segment);
  const segment = segmentOf(hole);
  const format = round.format === "pairs_rotation" ? SATURDAY_FORMATS[segment] : round.format === "singles_rotation" ? "singles" : null;

  async function save() {
    setBusy(true);
    setNote(null);
    const writes: ScoreWrite[] = subjects.map((s) => ({
      round_id: round.id,
      group_id: group.id,
      hole,
      golfer_id: s.golfer_id,
      side_key: s.side_key,
      strokes: value(s),
    }));
    try {
      const result = await saveScores(writes);
      onLocalSave(writes);
      if (result === "saved" && me?.golfer) {
        // Fire-and-forget: announce finished matches on the Clubhouse wall.
        postScoreUpdates(mergeScores(t, writes), round, group.id, hole, me.golfer.id).catch(() => {});
      }
      if (result === "queued") {
        setQueued(pendingCount());
        setNote("No signal. Saved on your phone and will send automatically.");
      }
      setDraft({});
      if (hole < 18) setHole(hole + 1);
    } catch (e) {
      setNote((e as Error).message);
    }
    setBusy(false);
  }

  const holeHasScores = rows.some((r) => r.hole === hole);

  async function clear() {
    if (!confirmClear) {
      setConfirmClear(true);
      return;
    }
    setBusy(true);
    setNote(null);
    try {
      await clearHole(group.id, hole);
      onLocalClear(hole);
      setQueued(pendingCount());
      setDraft({});
      setNote(`Hole ${hole} cleared.`);
    } catch (e) {
      setNote((e as Error).message);
    }
    setConfirmClear(false);
    setBusy(false);
  }

  return (
    <div className="px-4 py-4">
      <button onClick={onBack} className="mb-3 flex items-center gap-1 text-sm font-semibold text-navy">
        <ChevronLeft className="size-4" /> {group.name}
      </button>

      {round.locked && (
        <p className="mb-3 flex items-center gap-1 rounded-lg bg-parchment px-3 py-2 text-sm text-navy">
          <Lock className="size-4" /> This round is locked. Scores are final.
        </p>
      )}
      {queued > 0 && (
        <p className="mb-3 flex items-center gap-1 rounded-lg bg-gold/20 px-3 py-2 text-sm text-ink">
          <CloudOff className="size-4" /> {queued} score{queued > 1 ? "s" : ""} waiting for signal
        </p>
      )}

      <div className="flex items-center justify-between rounded-xl bg-navy px-3 py-3 text-cream">
        <button onClick={() => { setHole(Math.max(1, hole - 1)); setDraft({}); setConfirmClear(false); }} className="p-2" aria-label="Previous hole">
          <ChevronLeft className="size-6" />
        </button>
        <div className="text-center">
          <p className="font-display text-4xl leading-none">Hole {hole}</p>
          <p className="text-xs text-cream/70">
            Par {par[hole - 1]}
            {format && ` · ${FORMAT_LABEL[format]}`}
          </p>
        </div>
        <button onClick={() => { setHole(Math.min(18, hole + 1)); setDraft({}); setConfirmClear(false); }} className="p-2" aria-label="Next hole">
          <ChevronRight className="size-6" />
        </button>
      </div>

      <div className="mt-2 grid grid-cols-9 gap-1">
        {Array.from({ length: 18 }, (_, i) => i + 1).map((h) => {
          const done = rows.some((r) => r.hole === h);
          return (
            <button
              key={h}
              onClick={() => {
                setHole(h);
                setDraft({});
                setConfirmClear(false);
              }}
              className={`rounded py-1 text-xs font-semibold ${h === hole ? "bg-crimson text-cream" : done ? "bg-navy/15 text-navy" : "bg-white text-ink/40"}`}
            >
              {h}
            </button>
          );
        })}
      </div>

      <div className="mt-4 space-y-2">
        {subjects.map((s) => {
          const v = value(s);
          const isSaved = draft[s.key] === undefined && saved(s) !== null;
          const diff = v - par[hole - 1];
          return (
            <div key={s.key} className="flex items-center gap-3 rounded-xl border border-navy/10 bg-white p-3 shadow-sm">
              <span className="h-10 w-1.5 rounded-full" style={{ background: s.color }} />
              <p className="min-w-0 flex-1 truncate font-semibold">{s.label}</p>
              <button disabled={round.locked} onClick={() => bump(s, -1)} className="flex size-11 items-center justify-center rounded-full bg-parchment text-navy disabled:opacity-40" aria-label="One fewer">
                <Minus className="size-5" />
              </button>
              <div className="w-10 text-center">
                <p className={`font-display text-4xl leading-none ${isSaved ? "text-ink" : draft[s.key] !== undefined ? "text-crimson" : "text-ink/35"}`}>{v}</p>
                <p className="text-[10px] text-ink/50">{diff === 0 ? "par" : diff > 0 ? `+${diff}` : diff}</p>
              </div>
              <button disabled={round.locked} onClick={() => bump(s, 1)} className="flex size-11 items-center justify-center rounded-full bg-parchment text-navy disabled:opacity-40" aria-label="One more">
                <Plus className="size-5" />
              </button>
            </div>
          );
        })}
      </div>

      {!round.locked && subjects.length > 0 && (
        <button onClick={save} disabled={busy} className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl bg-crimson py-4 text-lg font-semibold text-cream disabled:opacity-60">
          {busy && <Loader2 className="size-5 animate-spin" />}
          Save hole {hole}
          {hole < 18 ? " & next" : ""}
        </button>
      )}
      {!round.locked && holeHasScores && (
        <button
          onClick={clear}
          disabled={busy}
          className={`mt-2 flex w-full items-center justify-center gap-2 rounded-xl border py-2.5 text-sm font-semibold disabled:opacity-60 ${confirmClear ? "border-crimson bg-crimson/10 text-crimson" : "border-navy/20 text-navy"}`}
        >
          <Eraser className="size-4" />
          {confirmClear ? `Tap again to clear all scores on hole ${hole}` : `Clear hole ${hole}`}
        </button>
      )}
      {subjects.length === 0 && <p className="mt-4 text-center text-sm text-ink/60">This group isn&apos;t set up yet. Ask the admin to finish the matchups.</p>}
      {note && <p className="mt-2 text-center text-sm text-crimson">{note}</p>}
      <p className="mt-2 text-center text-xs text-ink/50">Grey numbers are par placeholders. Anyone in the group can score for everyone.</p>

      {matches.length > 0 && (
        <div className="mt-6 space-y-2">
          <p className="font-display text-xl text-navy">Your matches</p>
          {matches.map((m) => {
            const mm = toMiniMatch(m);
            const result = scoreMiniMatch(mm, resolveSideCards(mm, book));
            const ta = t.teams.find((x) => x.id === m.team_a_id);
            const tb = t.teams.find((x) => x.id === m.team_b_id);
            const nm = (ids: string[]) => ids.map((id) => t.golfers.find((g) => g.id === id)?.last_name).join(" & ");
            return (
              <div key={m.id} className={`rounded-xl border bg-white p-3 shadow-sm ${m.segment === segment ? "border-crimson" : "border-navy/10"}`}>
                <p className="text-[11px] font-semibold tracking-wider text-crimson uppercase">
                  Holes {(m.segment - 1) * 6 + 1}–{m.segment * 6} · {FORMAT_LABEL[m.format]}
                </p>
                <p className="text-sm font-semibold">
                  {nm(m.side_a)} <span className="text-ink/40">vs</span> {nm(m.side_b)}
                </p>
                <div className="mt-1 flex items-center justify-between">
                  <HoleStrip holes={result.holes} colorA={ta?.color ?? "#999"} colorB={tb?.color ?? "#999"} />
                  <span className="text-xs font-semibold text-navy">
                    {result.margin > 0 ? `${nm(m.side_a)} ` : result.margin < 0 ? `${nm(m.side_b)} ` : ""}
                    {result.status}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
