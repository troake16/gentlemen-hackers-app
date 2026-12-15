"use client";

import { useState } from "react";
import { Button, ErrorText, Field, inputCls } from "@/components/admin/ui";
import { getSupabase } from "@/lib/supabase/client";

type Level = "scores" | "matchups" | "everything";

const LEVELS: { id: Level; label: string; desc: string }[] = [
  { id: "scores", label: "Scores only", desc: "Clears every hole score and the automatic score posts on the wall. Groups, matchups and rosters stay. Rounds are unlocked." },
  { id: "matchups", label: "Scores + groups and matchups", desc: "Also clears tee-time groups and every Saturday/Sunday matchup, so you can set them up again." },
  { id: "everything", label: "Everything (back to the draft)", desc: "Also empties the team rosters. Team names, colors, crests and captains stay, as do courses, rounds and trip details." },
];

export function ResetAdmin() {
  const [level, setLevel] = useState<Level>("scores");
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);

  async function run() {
    setBusy(true);
    setError(null);
    setDone(null);
    const { data, error } = await getSupabase().rpc("reset_active_trip", { p_level: level });
    setBusy(false);
    if (error) return setError(error.message);
    const r = data as { year: number; scores: number; posts: number; groups: number; roster_spots: number };
    setConfirm("");
    setDone(
      `${r.year} trip reset: ${r.scores} hole scores, ${r.posts} score posts` +
        (level !== "scores" ? `, ${r.groups} groups` : "") +
        (level === "everything" ? `, ${r.roster_spots} roster spots` : "") +
        " cleared.",
    );
  }

  return (
    <div className="space-y-4">
      <p className="text-sm text-ink/70">
        For testing the live trip. This only touches the <strong>current (active) trip</strong>. Past trips, the archive, titles and MVPs can&apos;t be
        affected. There is no undo.
      </p>
      <div className="space-y-2">
        {LEVELS.map((l) => (
          <label key={l.id} className={`block rounded-xl border p-3 ${level === l.id ? "border-crimson bg-crimson/5" : "border-navy/10 bg-white"}`}>
            <span className="flex items-center gap-2 font-semibold text-navy">
              <input type="radio" name="level" checked={level === l.id} onChange={() => setLevel(l.id)} />
              {l.label}
            </span>
            <span className="mt-1 block text-sm text-ink/60">{l.desc}</span>
          </label>
        ))}
      </div>
      <Field label='Type "RESET" to confirm'>
        <input className={inputCls} value={confirm} onChange={(e) => setConfirm(e.target.value)} autoCapitalize="characters" />
      </Field>
      <Button variant="danger" className="w-full" busy={busy} disabled={confirm.trim().toUpperCase() !== "RESET"} onClick={run}>
        Clear and start fresh
      </Button>
      <ErrorText error={error} />
      {done && <p className="rounded-lg bg-green-50 p-3 text-sm text-green-800">{done}</p>}
    </div>
  );
}
