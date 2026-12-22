"use client";

import { Lock, Plus, Unlock } from "lucide-react";
import { Button, Field, inputCls } from "@/components/admin/ui";
import { type Course, type CourseNine, type Golfer, type Round, ROUND_DAYS, type Tee } from "@/lib/db";
import { buildComboTee } from "@/lib/nines";
import { getSupabase } from "@/lib/supabase/client";
import type { Data } from "./data";
import { GroupEditor } from "./group-editor";
import { NinesPicker } from "./nines-picker";

const addMinutes = (iso: string, n: number) => new Date(new Date(iso).getTime() + n * 60000).toISOString();

export function RoundCard({
  round,
  data,
  golfers,
  courses,
  tees,
  nines,
  seedTeams,
  onChanged,
  onTeesChanged,
  onError,
}: {
  round: Round;
  data: Data;
  golfers: Golfer[];
  courses: Course[];
  tees: Tee[];
  nines: CourseNine[];
  seedTeams: string[][] | null;
  onChanged: () => void;
  onTeesChanged: () => Promise<void>;
  onError: (m: string | null) => void;
}) {
  const day = ROUND_DAYS.find((d) => d.day === round.day_number)!;
  const courseTees = tees.filter((t) => t.course_id === round.course_id);
  const courseNines = nines.filter((n) => n.course_id === round.course_id);
  const groups = data.groups.filter((g) => g.round_id === round.id);

  async function update(patch: Partial<Round>) {
    onError(null);
    const { error } = await getSupabase().from("rounds").update(patch).eq("id", round.id);
    if (error) onError(error.message);
    onChanged();
  }

  async function addGroup() {
    onError(null);
    // New tee times default to 10 minutes after the latest one, so filling out a wave is quick.
    const last = groups.map((g) => g.tee_time).filter(Boolean).sort().at(-1);
    const { error } = await getSupabase()
      .from("groups")
      .insert({ round_id: round.id, name: `Group ${groups.length + 1}`, sort: groups.length, tee_time: last ? addMinutes(last, 10) : null });
    if (error) onError(error.message);
    onChanged();
  }

  return (
    <section className="space-y-3 rounded-xl border border-navy/10 bg-white p-4 shadow-sm">
      <div className="flex items-start justify-between">
        <div>
          <p className="text-xs font-semibold tracking-wider text-crimson uppercase">{day.label}</p>
          <p className="font-display text-2xl text-navy">{day.blurb}</p>
        </div>
        <button
          onClick={() => update({ locked: !round.locked, status: !round.locked ? "final" : round.status })}
          className={`flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-semibold ${round.locked ? "bg-crimson text-cream" : "border border-navy/20 text-navy"}`}
        >
          {round.locked ? <Lock className="size-3" /> : <Unlock className="size-3" />}
          {round.locked ? "Locked" : "Lock scores"}
        </button>
      </div>
      <div className="grid grid-cols-2 gap-2">
        <Field label="Course">
          <select
            className={inputCls}
            value={round.course_id ?? ""}
            onChange={(e) => update({ course_id: e.target.value || null, tee_id: null })}
          >
            <option value="">Choose…</option>
            {courses.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Tees">
          <select className={inputCls} value={round.tee_id ?? ""} onChange={(e) => update({ tee_id: e.target.value || null })}>
            <option value="">{courseTees.length ? "Choose…" : "Add tees in Courses"}</option>
            {courseTees.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Date">
          <input type="date" className={inputCls} value={round.play_date ?? ""} onChange={(e) => update({ play_date: e.target.value || null })} />
        </Field>
        <Field label="Status">
          <select className={inputCls} value={round.status} onChange={(e) => update({ status: e.target.value as Round["status"] })}>
            <option value="scheduled">Scheduled</option>
            <option value="live">Live</option>
            <option value="final">Final</option>
          </select>
        </Field>
      </div>

      {courseNines.length >= 2 && (
        <NinesPicker
          key={`${round.course_id}-${round.tee_id}`}
          nines={courseNines}
          current={courseTees.find((t) => t.id === round.tee_id)}
          onUse={async (front, back, tee) => {
            onError(null);
            const { data: row, error } = await getSupabase()
              .from("tees")
              .upsert(buildComboTee(front, back, tee), { onConflict: "course_id,name" })
              .select("id")
              .single();
            if (error || !row) return onError(error?.message ?? "Could not save tees");
            await onTeesChanged();
            await update({ tee_id: row.id });
          }}
        />
      )}

      {groups.map((g) => (
        <GroupEditor
          key={`${g.id}-${round.play_date ?? ""}`}
          round={round}
          group={g}
          data={data}
          golfers={golfers}
          courseTees={courseTees}
          seedTeams={round.format === "singles_rotation" ? seedTeams : null}
          onChanged={onChanged}
          onError={onError}
        />
      ))}
      <Button variant="ghost" className="w-full" onClick={addGroup}>
        <Plus className="size-4" /> Add tee time
      </Button>
      <p className="text-xs text-ink/60">Set times now and leave players blank. Everyone sees the times on the schedule, and you can fill in groups later.</p>
    </section>
  );
}
