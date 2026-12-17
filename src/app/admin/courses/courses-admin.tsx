"use client";

import { useCallback, useEffect, useState } from "react";
import { ChevronLeft, ChevronRight, ImagePlus, Loader2, Plus, Trash2 } from "lucide-react";
import { Button, ErrorText, Field, inputCls } from "@/components/admin/ui";
import type { Course, CoursePhoto, Tee } from "@/lib/db";
import { shrinkImage } from "@/lib/image";
import { coursePhotos, coursePhotoUrl } from "@/lib/storage";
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
          <Field label="About" hint="One line under the course name on the weekend cards.">
            <textarea
              rows={2}
              className={inputCls}
              defaultValue={c.blurb ?? ""}
              onBlur={(e) => (e.target.value.trim() || null) !== (c.blurb ?? null) && run(supabase.from("courses").update({ blurb: e.target.value.trim() || null }).eq("id", c.id))}
            />
          </Field>
          <PhotosEditor
            course={c}
            onSave={(photos) => run(supabase.from("courses").update({ photos }).eq("id", c.id))}
            onError={setError}
          />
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

/**
 * Course photos for the weekend cards: first one is the cover. Uploads go to the public
 * `logos` bucket under courses/<course id>/; the built-in photos live in public/courses/.
 */
function PhotosEditor({ course, onSave, onError }: { course: Course; onSave: (photos: CoursePhoto[]) => void; onError: (msg: string) => void }) {
  const [busy, setBusy] = useState(false);
  const migrated = Array.isArray(course.photos);
  const photos = coursePhotos(course);

  async function add(files: FileList) {
    setBusy(true);
    const added: CoursePhoto[] = [];
    for (const file of Array.from(files)) {
      try {
        const { blob } = await shrinkImage(file, 1600, 0.85);
        const path = `courses/${course.id}/${crypto.randomUUID()}.jpg`;
        const { error } = await getSupabase().storage.from("logos").upload(path, blob, { contentType: "image/jpeg" });
        if (error) throw new Error(error.message);
        added.push({ path, credit: null });
      } catch (e) {
        onError(e instanceof Error ? e.message : "Upload failed");
      }
    }
    setBusy(false);
    if (added.length) onSave([...photos, ...added]);
  }

  function remove(i: number) {
    const p = photos[i];
    if (!p.path.startsWith("/")) getSupabase().storage.from("logos").remove([p.path]);
    onSave(photos.filter((_, j) => j !== i));
  }

  function move(i: number, d: -1 | 1) {
    const next = [...photos];
    [next[i], next[i + d]] = [next[i + d], next[i]];
    onSave(next);
  }

  return (
    <Field label="Photos" hint={migrated ? "First photo is the cover. Swipe through the rest on the card." : "Run the course-photos SQL in Supabase to edit these."}>
      <div className="space-y-2">
        {photos.map((p, i) => (
          <div key={p.path} className="flex items-center gap-2 rounded-lg bg-parchment/60 p-2">
            {/* eslint-disable-next-line @next/next/no-img-element -- admin thumbnail */}
            <img src={coursePhotoUrl(p.path)} alt="" className="h-12 w-20 shrink-0 rounded object-cover" />
            <input
              className={`${inputCls} min-w-0 flex-1 py-1 text-sm`}
              placeholder="Photo credit"
              defaultValue={p.credit ?? ""}
              disabled={!migrated}
              onBlur={(e) => (e.target.value.trim() || null) !== p.credit && onSave(photos.map((x, j) => (j === i ? { ...x, credit: e.target.value.trim() || null } : x)))}
            />
            {migrated && (
              <div className="flex shrink-0 items-center text-navy">
                <button type="button" aria-label="Move earlier" disabled={i === 0} onClick={() => move(i, -1)} className="p-1 disabled:opacity-30">
                  <ChevronLeft className="size-4" />
                </button>
                <button type="button" aria-label="Move later" disabled={i === photos.length - 1} onClick={() => move(i, 1)} className="p-1 disabled:opacity-30">
                  <ChevronRight className="size-4" />
                </button>
                <button type="button" aria-label="Remove photo" onClick={() => remove(i)} className="p-1 text-crimson">
                  <Trash2 className="size-4" />
                </button>
              </div>
            )}
          </div>
        ))}
        {migrated && (
          <label className="flex cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-navy/30 px-4 py-2 text-sm font-semibold text-navy">
            {busy ? <Loader2 className="size-4 animate-spin" /> : <ImagePlus className="size-4" />} Add photos
            <input type="file" accept="image/*" multiple className="hidden" disabled={busy} onChange={(e) => e.target.files?.length && add(e.target.files)} />
          </label>
        )}
      </div>
    </Field>
  );
}
