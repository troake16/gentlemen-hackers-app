"use client";

import { useCallback, useEffect, useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { Button, ErrorText, Field, inputCls } from "@/components/admin/ui";
import type { Course, Tee } from "@/lib/db";
import { getSupabase } from "@/lib/supabase/client";

const DEFAULT_PAR = [4, 4, 3, 5, 4, 4, 3, 4, 5, 4, 4, 3, 5, 4, 4, 3, 4, 5];

export function CoursesAdmin() {
  const [courses, setCourses] = useState<Course[]>([]);
  const [tees, setTees] = useState<Tee[]>([]);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    const supabase = getSupabase();
    const [{ data: c }, { data: t }] = await Promise.all([
      supabase.from("courses").select("*").order("name"),
      supabase.from("tees").select("*").order("name"),
    ]);
    setCourses((c as Course[]) ?? []);
    setTees((t as Tee[]) ?? []);
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- initial fetch
    load();
  }, [load]);

  async function run(op: PromiseLike<{ error: { message: string } | null }>) {
    setError(null);
    const { error } = await op;
    if (error) setError(error.message);
    await load();
  }
  const supabase = getSupabase();

  return (
    <div className="space-y-4">
      <ErrorText error={error} />
      {courses.map((c) => (
        <div key={c.id} className="space-y-3 rounded-xl border border-navy/10 bg-white p-4 shadow-sm">
          <Field label="Course">
            <input
              className={`${inputCls} font-semibold`}
              defaultValue={c.name}
              onBlur={(e) => e.target.value.trim() !== c.name && run(supabase.from("courses").update({ name: e.target.value.trim() }).eq("id", c.id))}
            />
          </Field>
          <Field label="Address" hint="Used for the Apple/Google Maps buttons.">
            <input
              className={inputCls}
              defaultValue={c.address ?? ""}
              onBlur={(e) => run(supabase.from("courses").update({ address: e.target.value.trim() || null }).eq("id", c.id))}
            />
          </Field>
          {tees
            .filter((t) => t.course_id === c.id)
            .map((t) => (
              <TeeEditor
                key={t.id}
                tee={t}
                onSave={(patch) => run(supabase.from("tees").update(patch).eq("id", t.id))}
                onDelete={() => run(supabase.from("tees").delete().eq("id", t.id))}
              />
            ))}
          <Button
            variant="ghost"
            className="w-full"
            onClick={() => run(supabase.from("tees").insert({ course_id: c.id, name: `Tees ${tees.filter((t) => t.course_id === c.id).length + 1}`, par: DEFAULT_PAR }))}
          >
            <Plus className="size-4" /> Add tees
          </Button>
        </div>
      ))}
      <Button variant="ghost" className="w-full" onClick={() => run(supabase.from("courses").insert({ name: `New Course ${courses.length + 1}` }))}>
        <Plus className="size-4" /> Add course
      </Button>
    </div>
  );
}

function TeeEditor({ tee, onSave, onDelete }: { tee: Tee; onSave: (p: Partial<Tee>) => void; onDelete: () => void }) {
  const [par, setPar] = useState(tee.par);
  const total = (from: number, to: number) => par.slice(from, to).reduce((s, p) => s + (p || 0), 0);

  return (
    <div className="space-y-2 rounded-lg bg-parchment/60 p-3">
      <div className="flex items-center gap-2">
        <input
          className={`${inputCls} flex-1 text-sm font-semibold`}
          defaultValue={tee.name}
          onBlur={(e) => e.target.value.trim() && e.target.value !== tee.name && onSave({ name: e.target.value.trim() })}
        />
        <span className="text-xs text-ink/60">Par {total(0, 18)}</span>
        <button onClick={onDelete} aria-label="Delete tees" className="text-crimson">
          <Trash2 className="size-4" />
        </button>
      </div>
      {[0, 9].map((start) => (
        <div key={start} className="grid grid-cols-[repeat(9,1fr)_2.5rem] items-center gap-1 text-center">
          {par.slice(start, start + 9).map((p, i) => (
            <div key={i}>
              <div className="text-[9px] text-ink/40">{start + i + 1}</div>
              <input
                inputMode="numeric"
                className="w-full rounded border border-navy/20 bg-white py-1 text-center text-sm"
                value={p || ""}
                onChange={(e) => {
                  const next = [...par];
                  next[start + i] = Number(e.target.value.replace(/\D/g, "").slice(0, 1)) || 0;
                  setPar(next);
                }}
                onBlur={() => par.every((x) => x >= 3 && x <= 6) && onSave({ par })}
              />
            </div>
          ))}
          <div className="pt-3 text-xs font-semibold text-navy">{total(start, start + 9)}</div>
        </div>
      ))}
    </div>
  );
}
