"use client";

import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Check, ChevronLeft, ChevronRight, CloudOff, Eraser, Info, LayoutList, Loader2, Lock, Minus, Plus, SquarePen } from "lucide-react";
import { HoleStrip } from "@/components/hole-strip";
import { PageHeader } from "@/components/page-header";
import { golferName, ROUND_DAYS, shortName, type Group, type Round } from "@/lib/db";
import { postScoreUpdates } from "@/lib/auto-posts";
import { parFor, scoreBook, toMiniMatch, useTournament, type Tournament } from "@/lib/live";
import { clearHole, flushQueue, onQueueChange, pendingScores, saveScores, subjectKey, type ScoreWrite } from "@/lib/score-queue";
import { FORMAT_LABEL, FORMAT_SCORING, resolveSideCards, SATURDAY_FORMATS, scoreMiniMatch, sideKey, type MatchFormat, type Segment } from "@/lib/scoring";
import { clock, currentTime, localDay } from "@/lib/today";
import { useMe } from "@/lib/use-me";

interface Subject {
  key: string;
  label: string;
  color: string;
  golfer_id: string | null;
  side_key: string | null;
}

const segmentOf = (hole: number) => Math.ceil(hole / 6) as Segment;
const HOLES = Array.from({ length: 18 }, (_, i) => i + 1);

/** One line telling the scorer exactly what to enter for this format. */
const FORMAT_HINT: Record<MatchFormat | "team_scramble", string> = {
  team_scramble: "One score for the team. Everyone hits, play the best shot.",
  two_man_scramble: "One score per pair. Both hit, play the best shot.",
  four_ball: "One score per pair. Each plays his own ball; enter the pair's better ball.",
  modified_alt_shot: "One score per pair. Both drive, pick one, then alternate shots.",
  singles: "Everyone enters his own score. Each match below is one golfer against another.",
};

const SCORE_NAME: Record<number, string> = { [-3]: "Albatross", [-2]: "Eagle", [-1]: "Birdie", 0: "Par", 1: "Bogey", 2: "Double", 3: "Triple" };
const scoreName = (diff: number) => SCORE_NAME[diff] ?? (diff > 0 ? `+${diff}` : `${diff}`);
const CHIP_NAME: Record<number, string> = { [-1]: "Birdie", 0: "Par", 1: "Bogey", 2: "Double" };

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

/** On Sunday, show the rows as the matches being played on these holes ("Roake v Brash"). */
type MatchRow = Tournament["matches"][number];

function sectionsFor(t: Tournament, round: Round, group: Group, hole: number, subjects: Subject[]): { title: string | null; match?: MatchRow; subjects: Subject[] }[] {
  if (round.format !== "singles_rotation") return [{ title: null, subjects }];
  const last = (id: string) => shortName(t.golfers.find((g) => g.id === id), t.golfers);
  const matches = t.matches.filter((m) => m.group_id === group.id && m.segment === segmentOf(hole));
  if (!matches.length) return [{ title: null, subjects }];
  const used = new Set<string>();
  const sections = matches.map((m) => {
    const ids = [...m.side_a, ...m.side_b];
    ids.forEach((id) => used.add(id));
    return { title: `${m.side_a.map(last).join(" & ")} v ${m.side_b.map(last).join(" & ")}`, match: m, subjects: ids.map((id) => subjects.find((s) => s.key === id)).filter((s): s is Subject => !!s) };
  });
  const rest = subjects.filter((s) => !used.has(s.key));
  return rest.length ? [...sections, { title: "Not in a match on these holes", subjects: rest }] : sections;
}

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
            window.scrollTo(0, 0);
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

function mergeScores(t: Tournament, rows: ScoreWrite[]): Tournament {
  const incoming = new Map(rows.map((r) => [subjectKey(r), r]));
  const kept = t.scores.filter((s) => !incoming.has(subjectKey(s)));
  const added = rows.map((r) => ({ ...r, id: `local-${subjectKey(r)}`, updated_at: new Date().toISOString() }));
  return { ...t, scores: [...kept, ...added] };
}

type Toast = { kind: "saved" | "queued" | "error"; text: string };

function GroupScorer({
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
    window.scrollTo(0, 0);
  }, []);

  // Keep trying to send scores saved without signal: now, every 20 seconds, and whenever the app comes back.
  useEffect(() => {
    const read = () => setQueued(pendingScores().filter((r) => r.group_id === group.id));
    read();
    const flush = async () => {
      const r = await flushQueue();
      if (r.rejected) setToast({ kind: "error", text: `${r.rejected} queued score${r.rejected > 1 ? "s were" : " was"} refused: ${r.rejectedReason}` });
    };
    flush();
    const timer = setInterval(flush, 20_000);
    const onVisible = () => document.visibilityState === "visible" && flush();
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("online", flush);
    const off = onQueueChange(read);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("online", flush);
      off();
    };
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
    window.scrollTo({ top: 0, behavior: "smooth" });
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

/** One scrollable row of 18, kept centered on the current hole. Colors show what's saved. */
function HoleGrid({
  hole,
  done,
  partial,
  queuedHoles,
  onPick,
}: {
  hole: number;
  done: (h: number) => boolean;
  partial: (h: number) => boolean;
  queuedHoles: Set<number>;
  onPick: (h: number) => void;
}) {
  const strip = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = strip.current;
    const btn = el?.querySelector<HTMLElement>(`[data-hole="${hole}"]`);
    if (el && btn) el.scrollTo({ left: btn.offsetLeft - el.clientWidth / 2 + btn.offsetWidth / 2, behavior: "smooth" });
  }, [hole]);
  return (
    <div ref={strip} className="-mx-4 flex gap-1 overflow-x-auto px-4 py-1.5 [scrollbar-width:none]">
      {HOLES.map((h) => {
        const state = queuedHoles.has(h) ? "queued" : done(h) ? "done" : partial(h) ? "partial" : "empty";
        return (
          <button
            key={h}
            data-hole={h}
            onClick={() => onPick(h)}
            aria-label={`Hole ${h}${state === "done" ? ", saved" : state === "queued" ? ", waiting for signal" : ""}`}
            className={`relative flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-base font-bold ${
              h === hole ? "ring-3 ring-crimson ring-offset-1" : ""
            } ${
              state === "done"
                ? "bg-navy text-cream"
                : state === "queued"
                  ? "bg-gold text-ink"
                  : state === "partial"
                    ? "bg-navy/25 text-navy"
                    : "border border-navy/20 bg-white text-ink/70"
            }`}
          >
            {h}
          </button>
        );
      })}
    </div>
  );
}

function HoleLegend() {
  return (
    <p className="flex flex-wrap justify-center gap-x-3 text-xs text-ink/70">
      <span className="flex items-center gap-1">
        <span className="size-3 rounded-sm bg-navy" /> Saved
      </span>
      <span className="flex items-center gap-1">
        <span className="size-3 rounded-sm bg-gold" /> Waiting for signal
      </span>
      <span className="flex items-center gap-1">
        <span className="size-3 rounded-sm border border-navy/30 bg-white" /> Not scored
      </span>
    </p>
  );
}

/** Two lines per player or pair: name, state and score on top, tap targets below. */
function ScoreRow({
  subject,
  par,
  value,
  state,
  locked,
  onSet,
}: {
  subject: Subject;
  par: number;
  value: number | null;
  state: "empty" | "draft" | "saved" | "queued";
  locked: boolean;
  onSet: (n: number) => void;
}) {
  const chips = [par - 1, par, par + 1, par + 2].filter((n) => n >= 1);
  const diff = value === null ? null : value - par;
  const offChips = value !== null && !chips.includes(value);
  return (
    <div
      className={`rounded-xl bg-white px-2.5 py-2 shadow-sm ${
        state === "draft" ? "border-2 border-crimson" : state === "empty" ? "border-2 border-dashed border-navy/30" : "border-2 border-navy/15"
      }`}
    >
      <div className="flex h-6 items-center gap-2">
        <span className="h-5 w-1.5 shrink-0 rounded-full" style={{ background: subject.color }} />
        <p className="min-w-0 flex-1 truncate text-base font-semibold">{subject.label}</p>
        <p className={`shrink-0 text-xs font-medium ${state === "draft" ? "text-crimson" : state === "empty" ? "text-ink/60" : "text-emerald-700"}`}>
          {state === "empty" ? "Tap a score" : state === "draft" ? "Not saved" : state === "queued" ? "On phone" : "✓ Saved"}
        </p>
        <p className="w-14 shrink-0 text-right leading-none">
          <span className="font-display text-3xl text-ink">{value ?? "–"}</span>
          {offChips && diff !== null && <span className="block text-[11px] font-semibold text-ink/70">{scoreName(diff)}</span>}
        </p>
      </div>
      {!locked && (
        <div className="mt-1.5 grid grid-cols-6 gap-1.5">
          <button onClick={() => onSet((value ?? par) - 1)} className="flex h-12 items-center justify-center rounded-lg bg-parchment text-navy" aria-label="One fewer">
            <Minus className="size-6" />
          </button>
          {chips.map((n) => (
            <button
              key={n}
              onClick={() => onSet(n)}
              className={`flex h-12 flex-col items-center justify-center rounded-lg leading-none ${value === n ? "bg-navy text-cream" : "border border-navy/20 bg-white text-navy"}`}
            >
              <span className="text-xl font-bold">{n}</span>
              <span className={`mt-0.5 text-[11px] font-medium ${value === n ? "text-cream/85" : "text-ink/60"}`}>{CHIP_NAME[n - par]}</span>
            </button>
          ))}
          {Array.from({ length: 4 - chips.length }, (_, i) => (
            <span key={`pad${i}`} />
          ))}
          <button onClick={() => onSet((value ?? par) + 1)} className="flex h-12 items-center justify-center rounded-lg bg-parchment text-navy" aria-label="One more">
            <Plus className="size-6" />
          </button>
        </div>
      )}
    </div>
  );
}

/** Live status of one mini-match, naming the side that leads ("Roake 2 UP thru 4"). */
function matchStatus(t: Tournament, m: MatchRow, book: ReturnType<typeof scoreBook>) {
  const last = (id: string) => shortName(t.golfers.find((g) => g.id === id), t.golfers);
  const mm = toMiniMatch(m);
  const r = scoreMiniMatch(mm, resolveSideCards(mm, book));
  const leader = r.margin > 0 ? m.side_a : r.margin < 0 ? m.side_b : null;
  const leadTeam = r.margin > 0 ? m.team_a_id : r.margin < 0 ? m.team_b_id : null;
  return {
    leadSide: r.margin > 0 ? "a" : r.margin < 0 ? "b" : null,
    color: leadTeam ? (t.teams.find((x) => x.id === leadTeam)?.color ?? "#999") : "#999",
    text: r.state === "not_started" ? "Not started" : leader ? `${leader.map(last).join(" & ")} ${r.status.replace(/^Won /, "won ")}` : r.status,
    short: r.state === "not_started" ? "Not started" : r.status.replace(/^Won /, "won "),
  };
}

/** One line per match on these holes: "Roake & Martin v Brash & Kane · 1 UP thru 2", leader in bold. */
function MatchStrip({ t, round, group, hole, book, par }: { t: Tournament; round: Round; group: Group; hole: number; book: ReturnType<typeof scoreBook>; par: number[] }) {
  const last = (id: string) => shortName(t.golfers.find((g) => g.id === id), t.golfers);
  if (round.format === "team_scramble") {
    const teamId = t.players.find((p) => p.group_id === group.id)?.team_id;
    const card = teamId ? book.team[teamId] : undefined;
    const played = (card ?? []).map((s, i) => (s === null ? null : s - par[i])).filter((d): d is number => d !== null);
    if (!played.length) return null;
    const toPar = played.reduce((a, b) => a + b, 0);
    return (
      <p className="mt-1 flex items-baseline justify-between rounded-xl bg-white px-3 py-2 shadow-sm">
        <span className="text-sm text-ink/70">Your team</span>
        <span className="font-bold text-navy">
          {toPar === 0 ? "Even" : toPar > 0 ? `+${toPar}` : toPar} thru {played.length}
        </span>
      </p>
    );
  }
  const seg = segmentOf(hole);
  const live = t.matches.filter((m) => m.group_id === group.id && m.segment === seg);
  if (!live.length) return null;
  return (
    <div className="mt-1 rounded-xl bg-white px-3 py-1.5 shadow-sm">
      {live.map((m) => {
        const st = matchStatus(t, m, book);
        return (
          <p key={m.id} className="flex items-center gap-2 py-0.5 text-sm">
            <span className="size-2.5 shrink-0 rounded-full" style={{ background: st.color }} />
            <span className="min-w-0 flex-1 leading-snug">
              <span className={st.leadSide === "a" ? "font-bold" : ""}>{m.side_a.map(last).join(" & ")}</span> <span className="text-ink/50">v</span>{" "}
              <span className={st.leadSide === "b" ? "font-bold" : ""}>{m.side_b.map(last).join(" & ")}</span>
            </span>
            <span className="shrink-0 font-bold text-navy">{st.short}</span>
          </p>
        );
      })}
    </div>
  );
}

/** Whole card at a glance, for spotting a wrong number. Tap a hole to fix it. */
function CardView({
  par,
  subjectsAt,
  savedAt,
  queuedHoles,
  onPick,
}: {
  par: number[];
  subjectsAt: (h: number) => Subject[];
  savedAt: (s: Subject, h: number) => number | null;
  queuedHoles: Set<number>;
  onPick: (h: number) => void;
}) {
  return (
    <div className="overflow-hidden rounded-xl border border-navy/15 bg-white shadow-sm">
      {HOLES.map((h) => {
        const subs = subjectsAt(h);
        return (
          <button key={h} onClick={() => onPick(h)} className="flex min-h-12 w-full items-center gap-3 border-b border-navy/10 px-3 py-2 text-left last:border-b-0">
            <span className="w-14 shrink-0">
              <span className="block text-base font-bold text-navy">Hole {h}</span>
              <span className="block text-xs text-ink/60">Par {par[h - 1]}</span>
            </span>
            <span className="flex min-w-0 flex-1 flex-wrap gap-x-3 gap-y-1">
              {subs.map((s) => {
                const v = savedAt(s, h);
                return (
                  <span key={s.key} className="flex items-center gap-1 text-base">
                    <span className="size-2.5 rounded-full" style={{ background: s.color }} />
                    <span className="max-w-24 truncate text-sm text-ink/70">{s.label.split(" & ").map((n) => n.split(" ").pop()).join("/")}</span>
                    <span className={`font-bold ${v === null ? "text-ink/40" : "text-ink"}`}>{v ?? "–"}</span>
                  </span>
                );
              })}
            </span>
            {queuedHoles.has(h) && <CloudOff className="size-4 shrink-0 text-gold" />}
            <ChevronRight className="size-4 shrink-0 text-navy/40" />
          </button>
        );
      })}
    </div>
  );
}
