"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, ImagePlus, Loader2, Trash2, X } from "lucide-react";
import { appScroller } from "@/lib/app-scroll";
import { golferName, type Golfer } from "@/lib/db";
import { shrinkImageSizes } from "@/lib/image";
import { getSupabase } from "@/lib/supabase/client";

interface Photo {
  id: string;
  trip_id: string;
  path: string;
  thumb_path: string | null;
  caption: string | null;
  posted_by: string | null;
  created_at: string;
}

const FULL = 2048; // long edge of the saved photo (px)
const THUMB = 480; // long edge of the grid thumbnail (px)
const PARALLEL = 2; // photos processed and uploaded at once (kept low for iPhone memory)
const SIGNED_FOR = 60 * 60 * 24; // signed URL lifetime (s)

/**
 * Photo gallery for one trip. Everyone in the club can look; golfers on that trip's
 * roster can add photos (enforced by RLS); the uploader or the admin can delete.
 * The admin can also add photos on behalf of a golfer on the roster: they're saved as
 * that golfer's own, so they show that golfer's name and the golfer can delete them.
 */
export function TripPhotos({
  tripId,
  golfers,
  myId,
  isAdmin,
  canUpload,
  rosterIds,
}: {
  tripId: string;
  golfers: Golfer[];
  myId: string | undefined;
  isAdmin: boolean;
  canUpload: boolean;
  /** Golfers on this trip, for the admin's "Photos from" picker. */
  rosterIds: string[];
}) {
  const [photos, setPhotos] = useState<Photo[] | undefined>(undefined);
  const [urls, setUrls] = useState<Record<string, string>>({});
  const [open, setOpen] = useState<number | null>(null);
  const [progress, setProgress] = useState<{ done: number; total: number; failed: number } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [fromId, setFromId] = useState(""); // admin only: whose photos these are ("" = my own)
  const input = useRef<HTMLInputElement>(null);
  const postedBy = (isAdmin && fromId) || myId;

  const load = useCallback(async () => {
    const s = getSupabase();
    const { data, error } = await s.from("photos").select("*").eq("trip_id", tripId).order("created_at", { ascending: false });
    if (error) {
      setError(error.message);
      setPhotos([]);
      return;
    }
    const list = (data as Photo[]) ?? [];
    const paths = list.flatMap((p) => [p.path, p.thumb_path]).filter((p): p is string => !!p);
    if (paths.length) {
      const { data: signed } = await s.storage.from("photos").createSignedUrls(paths, SIGNED_FOR);
      setUrls(Object.fromEntries((signed ?? []).map((x: { path: string | null; signedUrl: string }) => [x.path ?? "", x.signedUrl])));
    }
    setPhotos(list);
  }, [tripId]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- initial fetch
    load();
  }, [load]);

  async function upload(files: File[]) {
    if (!postedBy || files.length === 0) return;
    setError(null);
    const s = getSupabase();
    const state = { done: 0, total: files.length, failed: 0 };
    setProgress({ ...state });
    let lastError: string | null = null;

    const one = async (file: File) => {
      const id = crypto.randomUUID();
      const base = `trips/${tripId}/${postedBy}/${id}`;
      const [full, thumb] = await shrinkImageSizes(file, [
        { max: FULL, quality: 0.85 },
        { max: THUMB, quality: 0.75 },
      ]);
      const up = await s.storage.from("photos").upload(`${base}.jpg`, full.blob, { contentType: "image/jpeg" });
      if (up.error) throw up.error;
      const upT = await s.storage.from("photos").upload(`${base}-t.jpg`, thumb.blob, { contentType: "image/jpeg" });
      const { error } = await s.from("photos").insert({
        trip_id: tripId,
        path: `${base}.jpg`,
        thumb_path: upT.error ? null : `${base}-t.jpg`,
        width: full.width,
        height: full.height,
        posted_by: postedBy,
      });
      if (error) {
        await s.storage.from("photos").remove([`${base}.jpg`, `${base}-t.jpg`]);
        throw error;
      }
    };

    const queue = [...files];
    const worker = async () => {
      for (let f = queue.shift(); f; f = queue.shift()) {
        try {
          await one(f);
        } catch (e) {
          state.failed++;
          lastError = e instanceof Error ? e.message : String(e);
        }
        state.done++;
        setProgress({ ...state });
      }
    };
    await Promise.all(Array.from({ length: Math.min(PARALLEL, files.length) }, worker));

    setProgress(null);
    if (state.failed) setError(`${state.failed} of ${state.total} photos didn't upload${lastError ? ` (${lastError})` : ""}.`);
    await load();
  }

  async function remove(p: Photo) {
    if (!window.confirm("Delete this photo for everyone?")) return;
    const s = getSupabase();
    const { error } = await s.from("photos").delete().eq("id", p.id);
    if (error) return setError(error.message);
    await s.storage.from("photos").remove([p.path, p.thumb_path].filter((x): x is string => !!x));
    setOpen(null);
    await load();
  }

  const who = (id: string | null) => {
    const g = golfers.find((x) => x.id === id);
    return g ? golferName(g) : "Member";
  };

  const others = golfers.filter((g) => g.id !== myId && rosterIds.includes(g.id)).sort((a, b) => golferName(a).localeCompare(golferName(b)));

  return (
    <section>
      <div className="flex items-end justify-between">
        <h2 className="font-display text-2xl text-navy">
          Photos{photos && photos.length > 0 && <span className="ml-2 text-base text-ink/40">{photos.length}</span>}
        </h2>
        {canUpload && (
          <button
            onClick={() => input.current?.click()}
            disabled={!!progress}
            className="flex items-center gap-1 rounded-lg bg-crimson px-3 py-1.5 text-sm font-semibold text-cream disabled:opacity-60"
          >
            {progress ? <Loader2 className="size-4 animate-spin" /> : <ImagePlus className="size-4" />} Add photos
          </button>
        )}
        <input
          ref={input}
          type="file"
          accept="image/*"
          multiple
          className="hidden"
          onChange={(e) => {
            const files = Array.from(e.target.files ?? []);
            e.target.value = "";
            upload(files);
          }}
        />
      </div>

      {isAdmin && canUpload && others.length > 0 && (
        <label className="mt-2 flex items-center gap-3 text-sm font-semibold text-navy">
          <span className="shrink-0">Photos from</span>
          <select
            value={fromId}
            onChange={(e) => setFromId(e.target.value)}
            disabled={!!progress}
            className="min-w-0 flex-1 rounded-lg border border-navy/20 bg-white px-3 py-2 text-base font-normal text-ink disabled:opacity-60"
          >
            <option value="">Me</option>
            {others.map((g) => (
              <option key={g.id} value={g.id}>
                {golferName(g)}
              </option>
            ))}
          </select>
        </label>
      )}

      {progress && (
        <div className="mt-2 rounded-lg bg-parchment px-3 py-2 text-sm text-ink/70">
          Uploading {Math.min(progress.done + 1, progress.total)} of {progress.total}…
          <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-navy/10">
            <div className="h-full bg-crimson transition-all" style={{ width: `${(progress.done / progress.total) * 100}%` }} />
          </div>
        </div>
      )}
      {error && <p className="mt-2 text-sm text-crimson">{error}</p>}

      {photos === undefined ? (
        <p className="flex justify-center py-6 text-ink/40">
          <Loader2 className="size-5 animate-spin" />
        </p>
      ) : photos.length === 0 ? (
        <p className="mt-2 rounded-xl border border-dashed border-navy/20 px-4 py-6 text-center text-sm text-ink/50">
          {canUpload ? "No photos yet. You were on this trip, so add some from your camera roll." : "No photos yet. Anyone on this trip's roster can add them."}
        </p>
      ) : (
        <div className="mt-2 grid grid-cols-3 gap-1 overflow-hidden rounded-xl">
          {photos.map((p, i) => {
            const src = urls[p.thumb_path ?? ""] ?? urls[p.path];
            return (
              <button key={p.id} onClick={() => setOpen(i)} className="aspect-square bg-navy/5" aria-label={`Open photo ${i + 1}`}>
                {src && (
                  // eslint-disable-next-line @next/next/no-img-element -- signed Storage URL
                  <img src={src} alt="" loading="lazy" className="size-full object-cover" />
                )}
              </button>
            );
          })}
        </div>
      )}

      {open !== null && photos?.[open] && (
        <Lightbox
          photos={photos}
          index={open}
          urls={urls}
          onIndex={setOpen}
          onClose={() => setOpen(null)}
          who={who}
          canDelete={(p) => isAdmin || (!!myId && p.posted_by === myId)}
          onDelete={remove}
        />
      )}
    </section>
  );
}

function Lightbox({
  photos,
  index,
  urls,
  onIndex,
  onClose,
  who,
  canDelete,
  onDelete,
}: {
  photos: Photo[];
  index: number;
  urls: Record<string, string>;
  onIndex: (i: number) => void;
  onClose: () => void;
  who: (id: string | null) => string;
  canDelete: (p: Photo) => boolean;
  onDelete: (p: Photo) => void;
}) {
  const p = photos[index];
  const n = photos.length;
  const prev = useCallback(() => onIndex((index - 1 + n) % n), [index, n, onIndex]);
  const next = useCallback(() => onIndex((index + 1) % n), [index, n, onIndex]);
  const touch = useRef<{ x: number; y: number } | null>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      else if (e.key === "ArrowLeft") prev();
      else if (e.key === "ArrowRight") next();
    };
    window.addEventListener("keydown", onKey);
    const scroller = appScroller();
    if (scroller) scroller.style.overflowY = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      if (scroller) scroller.style.overflowY = "";
    };
  }, [onClose, prev, next]);

  return (
    <div
      className="fixed inset-0 z-50 flex flex-col bg-black text-cream"
      role="dialog"
      aria-modal="true"
      onTouchStart={(e) => (touch.current = { x: e.touches[0].clientX, y: e.touches[0].clientY })}
      onTouchEnd={(e) => {
        const t = touch.current;
        touch.current = null;
        if (!t) return;
        const dx = e.changedTouches[0].clientX - t.x;
        const dy = e.changedTouches[0].clientY - t.y;
        if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy)) (dx > 0 ? prev : next)();
        else if (dy > 90 && Math.abs(dy) > Math.abs(dx)) onClose();
      }}
    >
      <div className="pt-safe flex items-center justify-between px-3 py-2">
        <span className="text-sm text-cream/60">
          {index + 1} / {n}
        </span>
        <button onClick={onClose} aria-label="Close" className="rounded-full p-2 text-cream/80">
          <X className="size-6" />
        </button>
      </div>

      <div className="relative flex min-h-0 flex-1 items-center justify-center" onClick={(e) => e.target === e.currentTarget && onClose()}>
        {(urls[p.path] ?? urls[p.thumb_path ?? ""]) && (
          // eslint-disable-next-line @next/next/no-img-element -- signed Storage URL
          <img key={p.id} src={urls[p.path] ?? urls[p.thumb_path ?? ""]} alt="" className="max-h-full max-w-full object-contain select-none" draggable={false} />
        )}
        {n > 1 && (
          <>
            <button onClick={prev} aria-label="Previous photo" className="absolute left-1 rounded-full bg-black/40 p-2 text-cream/80">
              <ChevronLeft className="size-6" />
            </button>
            <button onClick={next} aria-label="Next photo" className="absolute right-1 rounded-full bg-black/40 p-2 text-cream/80">
              <ChevronRight className="size-6" />
            </button>
          </>
        )}
      </div>

      <div className="pb-safe flex items-center gap-3 px-4 py-3">
        <div className="min-w-0 flex-1 text-sm">
          <p className="font-semibold">{who(p.posted_by)}</p>
          <p className="text-xs text-cream/50">{new Date(p.created_at).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}</p>
        </div>
        {canDelete(p) && (
          <button onClick={() => onDelete(p)} aria-label="Delete photo" className="flex items-center gap-1 rounded-lg border border-cream/20 px-3 py-1.5 text-sm text-cream/80">
            <Trash2 className="size-4" /> Delete
          </button>
        )}
      </div>
    </div>
  );
}
