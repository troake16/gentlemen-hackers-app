"use client";

import Link from "next/link";
import { useState } from "react";
import { FlaskConical, X } from "lucide-react";
import { Button, ErrorText } from "@/components/admin/ui";
import { GOLFER_COLUMNS, type FreeAgent, type Golfer, type Group, type GroupPlayer, type Round, type Team, type TeamMember, type Trip } from "@/lib/db";
import { exitPractice, isPracticing, setPracticing, usePracticing } from "@/lib/practice";
import { planPracticeFill } from "@/lib/practice-fill";
import { getSupabase } from "@/lib/supabase/client";
import { useMe } from "@/lib/use-me";

const NOT_READY = "Practice mode isn't set up in the database yet. Run practice_mode.sql in the Supabase SQL editor first.";

async function must<T>(query: PromiseLike<{ data: unknown; error: { message: string } | null }>): Promise<T> {
  const { data, error } = await query;
  if (error) throw new Error(error.message);
  return data as T;
}

/** The practice trip, or null. Only finds it while practice mode is on. */
async function practiceTrip(): Promise<Trip | null> {
  return must<Trip | null>(getSupabase().from("trips").select("*").eq("is_practice", true).maybeSingle());
}

/** Turn practice mode on, making the practice copy the first time. */
async function enterPractice() {
  setPracticing(true);
  try {
    // Make sure the database is really separating practice from the real trip before anything is written.
    const { data: on } = await getSupabase().rpc("practice_mode");
    if (on !== true) throw new Error(NOT_READY);
    if (!(await practiceTrip())) await must(getSupabase().rpc("start_practice"));
  } catch (e) {
    setPracticing(false);
    throw e;
  }
}

async function fillPractice(): Promise<string> {
  const s = getSupabase();
  const trip = isPracticing() ? await practiceTrip() : null;
  if (!trip) throw new Error("Start practice mode first.");
  const [teams, members, free, golfers, rounds] = await Promise.all([
    must<Team[]>(s.from("teams").select("*").eq("trip_id", trip.id).order("name")),
    must<TeamMember[]>(s.from("team_members").select("*").eq("trip_id", trip.id)),
    must<FreeAgent[]>(s.from("trip_free_agents").select("*").eq("trip_id", trip.id)),
    must<Golfer[]>(s.from("golfers").select(GOLFER_COLUMNS).order("last_name")),
    must<Round[]>(s.from("rounds").select("*").eq("trip_id", trip.id).order("day_number")),
  ]);
  const groups = await must<Group[]>(s.from("groups").select("*").in("round_id", rounds.map((r) => r.id)));
  const players = await must<GroupPlayer[]>(s.from("group_players").select("*").in("group_id", groups.map((g) => g.id)));
  const plan = planPracticeFill({ tripId: trip.id, teams, members, freeAgentIds: free.map((f) => f.golfer_id), golfers, rounds, groups, players });

  if (plan.members.length) await must(s.from("team_members").insert(plan.members));
  if (plan.players.length) await must(s.from("group_players").insert(plan.players));
  if (plan.matches.length) await must(s.from("matches").insert(plan.matches));

  if (!plan.members.length && !plan.players.length) {
    return "Nothing to fill in. Rounds that already have players are left alone, and each round needs a tee time for every team.";
  }
  const days = new Set(plan.players.map((p) => groups.find((g) => g.id === p.group_id)?.round_id)).size;
  const added = `Added ${plan.members.length} golfer${plan.members.length === 1 ? "" : "s"} to teams`;
  if (!days) return `${added}, but no rounds were set up. Each round needs a tee time for every team, and every team needs four golfers.`;
  return `${added} and set up ${days} round${days === 1 ? "" : "s"}. You're ready to enter scores.`;
}

/** Admin home: start, refill, restart or leave practice mode. */
export function PracticeCard() {
  const practicing = usePracticing();
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);

  async function run(name: string, fn: () => Promise<string | void>) {
    setBusy(name);
    setError(null);
    setDone(null);
    try {
      setDone((await fn()) ?? null);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className={`rounded-xl border p-4 shadow-sm ${practicing ? "border-emerald-700/40 bg-emerald-50" : "border-navy/10 bg-white"}`}>
      <p className="flex items-center gap-2 font-semibold text-navy">
        <FlaskConical className="size-5 text-emerald-700" /> Practice mode{practicing && " is on"}
      </p>
      {practicing ? (
        <>
          <p className="mt-1 text-sm text-ink/70">
            You&apos;re using a private copy of the trip. Scores, teams, tee times and Clubhouse posts stay in practice, only you can see them, and no
            notifications go out.
          </p>
          <div className="mt-3 space-y-2">
            <Button className="w-full" busy={busy === "fill"} disabled={!!busy} onClick={() => run("fill", fillPractice)}>
              Fill in teams and matchups for me
            </Button>
            <div className="grid grid-cols-2 gap-2">
              <Button
                variant="ghost"
                busy={busy === "restart"}
                disabled={!!busy}
                onClick={() => {
                  if (!window.confirm("Throw away this practice trip and make a new copy of the real one?")) return;
                  run("restart", async () => {
                    await must(getSupabase().rpc("start_practice"));
                    return "Fresh copy of the real trip made.";
                  });
                }}
              >
                Start over
              </Button>
              <Button variant="danger" disabled={!!busy} onClick={exitPractice}>
                Exit practice
              </Button>
            </div>
          </div>
        </>
      ) : (
        <>
          <p className="mt-1 mb-3 text-sm text-ink/60">
            Try scoring and trip changes on a private copy of the trip. Nobody else sees it and no notifications go out. It&apos;s kept until you start over.
          </p>
          <Button className="w-full" busy={busy === "enter"} disabled={!!busy} onClick={() => run("enter", enterPractice)}>
            Go to practice mode
          </Button>
        </>
      )}
      {(error || done) && (
        <div className="mt-2">
          <ErrorText error={error} />
          {done && <p className="text-sm text-emerald-800">{done}</p>}
        </div>
      )}
    </div>
  );
}

/** Shown on every page while practicing. On a test build (Vercel preview), warns when it's using real data. */
export function PracticeBanner() {
  const practicing = usePracticing();
  const me = useMe();
  const realDataOnTestBuild = process.env.NEXT_PUBLIC_TEST_BUILD === "1" && !practicing && me?.golfer?.role === "admin";
  if (!practicing && !realDataOnTestBuild) return null;
  return (
    <div className="flex max-w-md items-center gap-2 rounded-full bg-emerald-700 py-1.5 pr-1.5 pl-3 text-sm text-white shadow-lg">
      <FlaskConical className="size-4 shrink-0" />
      {practicing ? (
        <>
          <span className="min-w-0 truncate">
            <strong>Practice mode</strong> · only you see this
          </span>
          <button onClick={exitPractice} className="flex shrink-0 items-center gap-1 rounded-full bg-white px-2.5 py-1 text-xs font-semibold text-emerald-900">
            <X className="size-3.5" /> Exit
          </button>
        </>
      ) : (
        <>
          <span className="min-w-0 truncate">
            <strong>Test version</strong> · using the real trip
          </span>
          <Link href="/admin" className="shrink-0 rounded-full bg-white px-2.5 py-1 text-xs font-semibold text-emerald-900">
            Practice
          </Link>
        </>
      )}
    </div>
  );
}
