"use client";

import { type ReactNode, useEffect, useState } from "react";
import { Check, ChevronLeft, ChevronRight, CloudOff, Eraser, Info, LayoutList, Loader2, Lock, SquarePen } from "lucide-react";
import { HoleStrip } from "@/components/hole-strip";
import { scrollAppToTop } from "@/lib/app-scroll";
import { postScoreUpdates } from "@/lib/auto-posts";
import { type Group, type Round, shortName } from "@/lib/db";
import { parFor, scoreBook, toMiniMatch, type Tournament } from "@/lib/live";
import { clearHole, onQueueChange, pendingScores, saveScores, type ScoreWrite, subjectKey } from "@/lib/score-queue";
import { FORMAT_LABEL, type MatchFormat, resolveSideCards, SATURDAY_FORMATS, scoreMiniMatch, segmentOf } from "@/lib/scoring";
import { useMe } from "@/lib/use-me";
import { CardView } from "./card-view";
import { HoleGrid, HoleLegend } from "./hole-grid";
import { matchStatus, MatchStrip } from "./match-status";
import { ScoreRow } from "./score-row";
import { HOLES, sectionsFor, type Subject, subjectsFor } from "./subjects";

/** One line telling the scorer exactly what to enter for this format. */
const FORMAT_HINT: Record<MatchFormat | "team_scramble", string> = {
  team_scramble: "One score for the team. Everyone hits, play the best shot.",
  two_man_scramble: "One score per pair. Both hit, play the best shot.",
  four_ball: "One score per pair. Each plays his own ball; enter the pair's better ball.",
  modified_alt_shot: "One score per pair. Both drive, pick one, then alternate shots.",
  singles: "Everyone enters his own score. Each match below is one golfer against another.",
};

export function mergeScores(t: Tournament, rows: ScoreWrite[]): Tournament {
  const incoming = new Map(rows.map((r) => [subjectKey(r), r]));
  const kept = t.scores.filter((s) => !incoming.has(subjectKey(s)));
  const added = rows.map((r) => ({ ...r, id: `local-${subjectKey(r)}`, updated_at: new Date().toISOString() }));
  return { ...t, scores: [...kept, ...added] };
}

type Toast = { kind: "saved" | "queued" | "error"; text: string };

export function GroupScorer({
  t,
  round,
  group,
  banner,
  onBack,
  onLocalSave,
  onLocalClear,
}: {
  t: Tournament;
  round: Round;
  group: Group;
  banner: ReactNode;
  onBack: () => void;
  onLocalSave: (rows: ScoreWrite[]) => void;
  onLocalClear: (hole: number) => void;
}) {
  const me = useMe();
  const rows = t.scores.filter((s) => s.group_id === group.id);
  const book = scoreBook(rows);
  const par = parFor(t, round, group);
  const subjectsAt = (h: number) => subjectsFor(t, round, group, h);
  const savedAt = (s: Subject, h: number) => (s.golfer_id ? book.golfer[s.golfer_id] : book.team[s.side_key!])?.[h - 1] ?? null;
  const holeDone = (h: number) => {
    const subs = subjectsAt(h);
    return subs.length > 0 && subs.every((s) => savedAt(s, h) !== null);
  };
  const firstOpen = HOLES.find((h) => !holeDone(h)) ?? 18;

  const [hole, setHole] = useState(firstOpen);
  const [view, setView] = useState<"hole" | "card">("hole");
  const [draft, setDraft] = useState<Record<string, number>>({});
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState<Toast | null>(null);
  const [queued, setQueued] = useState<ScoreWrite[]>([]);
  const [confirmClear, setConfirmClear] = useState(false);
  const [pendingNav, setPendingNav] = useState<number | null>(null);
  const [showHint, setShowHint] = useState(false);

  // Opening a group from a scrolled list would otherwise keep the old scroll position and hide the score inputs.
  useEffect(() => {
    scrollAppToTop();
  }, []);

  // QueueSender (in the layout) sends these; here we only show what's still waiting.
  useEffect(() => {
    const read = () => setQueued(pendingScores().filter((r) => r.group_id === group.id));
    read();
    return onQueueChange(read);
  }, [group.id]);

  useEffect(() => {
    if (!toast || toast.kind === "error") return;
    const timer = setTimeout(() => setToast(null), 2500);
    return () => clearTimeout(timer);
  }, [toast]);

  const subjects = subjectsAt(hole);
  const sections = sectionsFor(t, round, group, hole, subjects);
  const holePar = par[hole - 1];
  const value = (s: Subject) => draft[s.key] ?? savedAt(s, hole);
  const setValue = (s: Subject, n: number) => setDraft((x) => ({ ...x, [s.key]: Math.min(15, Math.max(1, n)) }));
  const missing = subjects.filter((s) => value(s) === null).length;
  const dirty = subjects.some((s) => draft[s.key] !== undefined && draft[s.key] !== savedAt(s, hole));
  const queuedHoles = new Set(queued.map((r) => r.hole));

  const matches = t.matches.filter((m) => m.group_id === group.id).sort((a, b) => a.segment - b.segment);
  const segment = segmentOf(hole);
  const format: MatchFormat | "team_scramble" | null =
    round.format === "pairs_rotation" ? SATURDAY_FORMATS[segment] : round.format === "singles_rotation" ? "singles" : round.format === "team_scramble" ? "team_scramble" : null;
  const last = (id: string) => shortName(t.golfers.find((g) => g.id === id), t.golfers);

  function moveTo(h: number) {
    setHole(h);
    setDraft({});
    setConfirmClear(false);
    setPendingNav(null);
    setView("hole");
    scrollAppToTop("smooth");
  }

  /** Leaving a hole: save it if every score is in, otherwise ask before throwing the changes away. */
  function go(h: number) {
    if (h === hole && view === "hole") return;
    if (!dirty) return moveTo(h);
    if (missing === 0) return save(h);
    setPendingNav(h);
  }

  async function save(next = hole < 18 ? hole + 1 : hole) {
    if (missing > 0) return;
    setBusy(true);
    setToast(null);
    const writes: ScoreWrite[] = subjects.map((s) => ({
      round_id: round.id,
      group_id: group.id,
      hole,
      golfer_id: s.golfer_id,
      side_key: s.side_key,
      strokes: value(s)!,
    }));
    try {
      const result = await saveScores(writes);
      onLocalSave(writes);
      if (result === "saved" && me?.golfer) {
        // Fire-and-forget: announce finished matches and big moments on the Clubhouse wall (and by push).
        postScoreUpdates(t, mergeScores(t, writes), round, group.id, hole, me.golfer.id).catch(() => {});
      }
      setToast(
        result === "queued"
          ? { kind: "queued", text: `Hole ${hole} saved on your phone. It sends when you get signal.` }
          : { kind: "saved", text: `Hole ${hole} saved` },
      );
      moveTo(next);
    } catch (e) {
      setToast({ kind: "error", text: (e as Error).message });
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
    setToast(null);
    try {
      await clearHole(group.id, hole);
      onLocalClear(hole);
      setDraft({});
      setToast({ kind: "saved", text: `Hole ${hole} cleared` });
    } catch (e) {
      setToast({ kind: "error", text: (e as Error).message });
    }
    setConfirmClear(false);
    setBusy(false);
  }

  const allDone = HOLES.every(holeDone);

  return (
    <div className="pb-4">
      {/* Compact header: group bar + hole picker in one navy block, so every score input fits on an iPhone without scrolling. */}
      <header className="pt-safe bg-navy text-cream">
        <div className="flex h-11 items-center gap-1 px-1">
          <button onClick={onBack} className="flex h-11 items-center gap-0.5 rounded-lg px-2 font-semibold">
            <ChevronLeft className="size-5" /> Groups
          </button>
          <p className="min-w-0 flex-1 truncate text-center font-semibold text-cream/85">{group.name}</p>
          <button
            onClick={() => (view === "hole" ? (dirty ? setPendingNav(-1) : setView("card")) : setView("hole"))}
            className="flex h-11 items-center gap-1 rounded-lg px-3 font-semibold"
          >
            {view === "hole" ? <LayoutList className="size-5" /> : <SquarePen className="size-5" />}
            {view === "hole" ? "Card" : "Score"}
          </button>
        </div>
        {view === "hole" && (
          <div className="flex h-14 items-center justify-between px-1 pb-1">
            <button onClick={() => go(Math.max(1, hole - 1))} disabled={hole === 1} className="flex size-12 items-center justify-center disabled:opacity-30" aria-label="Previous hole">
              <ChevronLeft className="size-8" />
            </button>
            <div className="flex min-w-0 items-baseline gap-2.5">
              <p className="font-display text-4xl leading-none">Hole {hole}</p>
              <p className="truncate text-sm text-cream/85">
                Par {holePar}
                {format && format !== "team_scramble" && ` · ${FORMAT_LABEL[format]}`}
              </p>
            </div>
            <button onClick={() => go(Math.min(18, hole + 1))} disabled={hole === 18} className="flex size-12 items-center justify-center disabled:opacity-30" aria-label="Next hole">
              <ChevronRight className="size-8" />
            </button>
          </div>
        )}
        <div className="h-1 bg-crimson" />
      </header>

      {banner}

      <div className="px-4 pt-2">
        {round.locked && (
          <p className="mb-3 flex items-center gap-2 rounded-lg bg-parchment px-3 py-2 text-sm font-medium text-navy">
            <Lock className="size-4" /> This round is locked. Scores are final.
          </p>
        )}
        {queued.length > 0 && (
          <p className="mb-3 flex items-center gap-2 rounded-lg bg-gold/25 px-3 py-2 text-sm font-medium text-ink">
            <CloudOff className="size-4 shrink-0" /> {queued.length} score{queued.length > 1 ? "s" : ""} waiting for signal. They send automatically.
          </p>
        )}
        {allDone && queued.length === 0 && (
          <p className="mb-3 flex items-center gap-2 rounded-lg bg-emerald-700 px-3 py-2 text-sm font-semibold text-white">
            <Check className="size-4" /> Card complete. All 18 holes are saved.
          </p>
        )}

        {view === "card" ? (
          <CardView par={par} subjectsAt={subjectsAt} savedAt={savedAt} queuedHoles={queuedHoles} onPick={moveTo} />
        ) : (
          <>
            <HoleGrid hole={hole} done={holeDone} partial={(h) => rows.some((r) => r.hole === h)} queuedHoles={queuedHoles} onPick={go} />

            {/* Sunday's match status rides on the section titles above each pair of players instead. */}
            {round.format !== "singles_rotation" && <MatchStrip t={t} round={round} group={group} hole={hole} book={book} par={par} />}

            {/* One line until tapped; Sunday's section titles already say who plays whom. */}
            {format && format !== "singles" && (
              <button onClick={() => setShowHint((x) => !x)} className="mt-2 flex w-full items-start gap-2 rounded-lg bg-parchment px-3 py-1.5 text-left text-sm text-ink">
                <Info className="mt-0.5 size-4 shrink-0 text-navy" />
                <span className={showHint ? "" : "line-clamp-1"}>
                  {FORMAT_HINT[format]}
                  {showHint && format === "modified_alt_shot" && " Example: A's drive is picked, so B hits the 2nd shot, A the 3rd, and so on."}
                  {showHint && format === "four_ball" && " Example: you make 5 and your partner makes 4, enter 4."}
                </span>
              </button>
            )}

            {pendingNav !== null && (
              <div className="mt-3 rounded-xl border-2 border-crimson bg-crimson/5 p-3">
                <p className="font-semibold text-crimson">Hole {hole} isn&apos;t saved yet.</p>
                <p className="text-sm text-ink/80">{missing > 0 ? `${missing} still need${missing === 1 ? "s" : ""} a score.` : "Save it or throw the changes away."}</p>
                <div className="mt-2 grid grid-cols-2 gap-2">
                  <button onClick={() => setPendingNav(null)} className="h-12 rounded-lg bg-navy font-semibold text-cream">
                    Keep scoring
                  </button>
                  <button
                    onClick={() => {
                      const target = pendingNav;
                      setDraft({});
                      if (target === -1) {
                        setPendingNav(null);
                        setView("card");
                      } else moveTo(target);
                    }}
                    className="h-12 rounded-lg border border-crimson font-semibold text-crimson"
                  >
                    Discard changes
                  </button>
                </div>
              </div>
            )}

            <div className="mt-2 space-y-2">
              {sections.map((sec, i) => (
                <div key={sec.title ?? i} className="space-y-1.5">
                  {sec.title && (
                    <p className="flex items-baseline gap-2 text-xs font-semibold tracking-wide text-navy uppercase">
                      <span className="min-w-0 flex-1 truncate">{sec.title}</span>
                      {sec.match && <span className="shrink-0 tracking-normal text-crimson normal-case">{matchStatus(t, sec.match, book).text}</span>}
                    </p>
                  )}
                  {sec.subjects.map((s) => (
                    <ScoreRow
                      key={s.key}
                      subject={s}
                      par={holePar}
                      value={value(s)}
                      state={draft[s.key] !== undefined && draft[s.key] !== savedAt(s, hole) ? "draft" : savedAt(s, hole) !== null ? (queued.some((r) => r.hole === hole && (r.golfer_id ?? r.side_key) === s.key) ? "queued" : "saved") : "empty"}
                      locked={round.locked}
                      onSet={(n) => setValue(s, n)}
                    />
                  ))}
                </div>
              ))}
            </div>

            {!round.locked && subjects.length > 0 && (
              <button
                onClick={() => (dirty || hole === 18 ? save() : go(Math.min(18, hole + 1)))}
                disabled={busy || missing > 0 || (!dirty && hole === 18)}
                className="mt-3 flex h-14 w-full items-center justify-center gap-2 rounded-xl bg-crimson text-lg font-semibold text-cream disabled:bg-ink/25 disabled:text-ink/70"
              >
                {busy && <Loader2 className="size-5 animate-spin" />}
                {missing > 0
                  ? `${missing} ${missing === 1 ? "score" : "scores"} still needed`
                  : dirty
                    ? `Save hole ${hole}${hole < 18 ? " & next" : ""}`
                    : hole < 18
                      ? `Saved. Next hole`
                      : "Hole 18 saved"}
              </button>
            )}

            {!round.locked && holeHasScores && (
              <button
                onClick={clear}
                disabled={busy}
                className={`mt-2 flex h-12 w-full items-center justify-center gap-2 rounded-xl border text-sm font-semibold disabled:opacity-60 ${confirmClear ? "border-crimson bg-crimson/10 text-crimson" : "border-navy/20 text-navy"}`}
              >
                <Eraser className="size-4" />
                {confirmClear ? `Tap again to clear all scores on hole ${hole}` : `Clear hole ${hole}`}
              </button>
            )}
            {subjects.length === 0 && <p className="mt-4 text-center text-sm text-ink/70">This group isn&apos;t set up yet. Ask the admin to finish the matchups.</p>}
            <p className="mt-3 text-center text-sm text-ink/60">Anyone in the group can score for everyone.</p>
            <div className="mt-2">
              <HoleLegend />
            </div>
          </>
        )}

        {matches.length > 0 && (
          <div className="mt-6 space-y-2">
            <p className="font-display text-2xl text-navy">Matches in this group</p>
            {matches.map((m) => {
              const mm = toMiniMatch(m);
              const result = scoreMiniMatch(mm, resolveSideCards(mm, book));
              const ta = t.teams.find((x) => x.id === m.team_a_id);
              const tb = t.teams.find((x) => x.id === m.team_b_id);
              const nm = (ids: string[]) => ids.map(last).join(" & ");
              return (
                <div key={m.id} className={`rounded-xl border bg-white p-3 shadow-sm ${m.segment === segment ? "border-2 border-crimson" : "border-navy/10"}`}>
                  <p className="text-xs font-semibold tracking-wider text-crimson uppercase">
                    Holes {(m.segment - 1) * 6 + 1}–{m.segment * 6} · {FORMAT_LABEL[m.format]}
                  </p>
                  <p className="font-semibold">
                    {nm(m.side_a)} <span className="text-ink/50">vs</span> {nm(m.side_b)}
                  </p>
                  <div className="mt-1 flex items-center justify-between gap-2">
                    <HoleStrip holes={result.holes} colorA={ta?.color ?? "#999"} colorB={tb?.color ?? "#999"} />
                    <span className="text-right text-sm font-semibold text-navy">
                      {result.margin > 0 ? `${nm(m.side_a)} ` : result.margin < 0 ? `${nm(m.side_b)} ` : ""}
                      {result.status}
                      {result.statusNote && <span className="block text-xs font-normal text-ink/60">{result.statusNote}</span>}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {toast && (
        <div className="pointer-events-none fixed inset-x-0 bottom-24 z-40 flex justify-center px-4">
          <p
            role="status"
            className={`pointer-events-auto flex max-w-sm items-center gap-2 rounded-full px-4 py-3 text-base font-semibold shadow-lg ${
              toast.kind === "saved" ? "bg-emerald-700 text-white" : toast.kind === "queued" ? "bg-gold text-ink" : "bg-crimson text-cream"
            }`}
            onClick={() => setToast(null)}
          >
            {toast.kind === "saved" ? <Check className="size-5" /> : toast.kind === "queued" ? <CloudOff className="size-5" /> : null}
            {toast.text}
          </p>
        </div>
      )}
    </div>
  );
}
