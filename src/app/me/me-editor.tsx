"use client";

import { useEffect, useImperativeHandle, useRef, useState } from "react";
import Link from "next/link";
import { Camera, Loader2, Plus, Trash2 } from "lucide-react";
import { Avatar } from "@/components/avatar";
import { Button, ErrorText, Field, inputCls } from "@/components/admin/ui";
import type { Golfer, ProfileLink } from "@/lib/db";
import { getSupabase } from "@/lib/supabase/client";
import { useMe } from "@/lib/use-me";

const PRESETS = ["GHIN", "18Birdies", "The Grint", "Instagram"];
const OUT = 512; // saved avatar size (px)
const VIEW = 260; // crop preview size (px)

export function MeEditor() {
  const me = useMe();
  const [g, setG] = useState<Golfer | null>(null);
  const [tagline, setTagline] = useState("");
  const [links, setLinks] = useState<ProfileLink[]>([]);
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const cropRef = useRef<CropperHandle>(null);

  useEffect(() => {
    if (!me?.golfer) return;
    getSupabase()
      .from("golfers")
      .select("*")
      .eq("id", me.golfer.id)
      .single()
      .then(({ data }: { data: unknown }) => {
        const row = data as Golfer;
        setG(row);
        setTagline(row.tagline ?? "");
        setLinks(Array.isArray(row.links) ? row.links : []);
      });
  }, [me]);

  if (me === undefined || (me?.golfer && !g)) {
    return (
      <p className="flex justify-center py-10 text-ink/50">
        <Loader2 className="size-6 animate-spin" />
      </p>
    );
  }
  if (!me?.golfer || !g) return <p className="px-5 py-8 text-center text-ink/60">Your email isn&apos;t on the roster yet.</p>;

  async function save() {
    if (!g) return;
    setBusy(true);
    setError(null);
    setSaved(false);
    const supabase = getSupabase();
    let avatar_path = g.avatar_path;
    if (file && cropRef.current) {
      const blob = await cropRef.current.export();
      const path = `${g.id}/avatar-${Date.now()}.jpg`;
      const { error } = await supabase.storage.from("avatars").upload(path, blob, { contentType: "image/jpeg" });
      if (error) {
        setBusy(false);
        return setError(error.message);
      }
      avatar_path = path;
    }
    const cleanLinks = links
      .map((l) => ({ label: l.label.trim(), url: l.url.trim() }))
      .filter((l) => l.label && l.url)
      .map((l) => ({ ...l, url: /^https?:\/\//.test(l.url) ? l.url : `https://${l.url}` }));
    const { error } = await supabase.from("golfers").update({ tagline: tagline.trim() || null, links: cleanLinks, avatar_path }).eq("id", g.id);
    setBusy(false);
    if (error) return setError(error.message);
    setG({ ...g, avatar_path, tagline, links: cleanLinks });
    setLinks(cleanLinks);
    setFile(null);
    setSaved(true);
  }

  return (
    <div className="space-y-5 px-4 py-5">
      <div className="flex flex-col items-center gap-3">
        {file ? (
          <Cropper ref={cropRef} file={file} />
        ) : (
          <Avatar golfer={g} size={140} />
        )}
        <label className="flex cursor-pointer items-center gap-1 rounded-lg border border-navy/30 px-3 py-1.5 text-sm font-semibold text-navy">
          <Camera className="size-4" /> {g.avatar_path || file ? "Change photo" : "Add photo"}
          <input type="file" accept="image/*" className="hidden" onChange={(e) => e.target.files?.[0] && setFile(e.target.files[0])} />
        </label>
        {file && <p className="text-xs text-ink/50">Drag to position, slide to zoom.</p>}
      </div>

      <Field label="Tagline / quote">
        <input className={inputCls} value={tagline} maxLength={140} onChange={(e) => setTagline(e.target.value)} placeholder="Say something you'll regret" />
      </Field>

      <div>
        <p className="mb-1 text-xs font-semibold tracking-wider text-navy/70 uppercase">Links</p>
        <div className="space-y-2">
          {links.map((l, i) => (
            <div key={i} className="flex gap-2">
              <input
                className={`${inputCls} w-28 text-sm`}
                value={l.label}
                placeholder="Label"
                onChange={(e) => setLinks((x) => x.map((y, j) => (j === i ? { ...y, label: e.target.value } : y)))}
              />
              <input
                className={`${inputCls} flex-1 text-sm`}
                value={l.url}
                placeholder="https://…"
                inputMode="url"
                onChange={(e) => setLinks((x) => x.map((y, j) => (j === i ? { ...y, url: e.target.value } : y)))}
              />
              <button aria-label="Remove link" onClick={() => setLinks((x) => x.filter((_, j) => j !== i))} className="text-crimson">
                <Trash2 className="size-4" />
              </button>
            </div>
          ))}
        </div>
        <div className="mt-2 flex flex-wrap gap-1.5">
          {PRESETS.filter((p) => !links.some((l) => l.label === p)).map((p) => (
            <button key={p} onClick={() => setLinks((x) => [...x, { label: p, url: "" }])} className="flex items-center gap-0.5 rounded-full bg-parchment px-2.5 py-1 text-xs font-semibold text-navy">
              <Plus className="size-3" /> {p}
            </button>
          ))}
          <button onClick={() => setLinks((x) => [...x, { label: "", url: "" }])} className="flex items-center gap-0.5 rounded-full bg-parchment px-2.5 py-1 text-xs font-semibold text-navy">
            <Plus className="size-3" /> Custom
          </button>
        </div>
      </div>

      {g.bio && (
        <div>
          <p className="mb-1 text-xs font-semibold tracking-wider text-navy/70 uppercase">Bio (written by the admin)</p>
          <p className="text-sm text-ink/70">{g.bio}</p>
        </div>
      )}

      <ErrorText error={error} />
      {saved && <p className="text-sm text-green-700">Saved.</p>}
      <div className="flex gap-2">
        <Button onClick={save} busy={busy} className="flex-1">
          Save profile
        </Button>
        <Link href={`/golfer/${g.id}`} className="flex items-center rounded-lg border border-navy/30 px-4 text-sm font-semibold text-navy">
          View
        </Link>
      </div>
    </div>
  );
}

interface CropperHandle {
  export: () => Promise<Blob>;
}

/** Square crop with drag-to-pan and zoom. Exports a 512px JPEG. */
function Cropper({ file, ref }: { file: File; ref: React.Ref<CropperHandle> }) {
  const [img, setImg] = useState<HTMLImageElement | null>(null);
  const [zoom, setZoom] = useState(1);
  const [pos, setPos] = useState({ x: 0, y: 0 });
  const drag = useRef<{ x: number; y: number; px: number; py: number } | null>(null);

  useEffect(() => {
    const url = URL.createObjectURL(file);
    const el = new Image();
    el.onload = () => {
      setImg(el);
      setZoom(1);
      setPos({ x: 0, y: 0 });
    };
    el.src = url;
    return () => URL.revokeObjectURL(url);
  }, [file]);

  // Scale so the short side fills the square at zoom 1.
  const base = img ? VIEW / Math.min(img.width, img.height) : 1;
  const scale = base * zoom;
  const w = img ? img.width * scale : VIEW;
  const h = img ? img.height * scale : VIEW;
  const clamp = (p: { x: number; y: number }) => ({
    x: Math.min(0, Math.max(VIEW - w, p.x)),
    y: Math.min(0, Math.max(VIEW - h, p.y)),
  });
  const offset = clamp({ x: pos.x + (VIEW - w) / 2, y: pos.y + (VIEW - h) / 2 });

  useImperativeHandle(
    ref,
    () => ({
      export: () =>
        new Promise<Blob>((resolve) => {
          const canvas = document.createElement("canvas");
          canvas.width = OUT;
          canvas.height = OUT;
          const ctx = canvas.getContext("2d")!;
          const k = OUT / VIEW;
          if (img) ctx.drawImage(img, offset.x * k, offset.y * k, w * k, h * k);
          canvas.toBlob((b) => resolve(b!), "image/jpeg", 0.88);
        }),
    }),
    [img, offset.x, offset.y, w, h],
  );

  return (
    <div className="flex flex-col items-center gap-2">
      <div
        className="relative touch-none overflow-hidden rounded-full bg-parchment"
        style={{ width: VIEW, height: VIEW }}
        onPointerDown={(e) => {
          (e.target as Element).setPointerCapture(e.pointerId);
          drag.current = { x: e.clientX, y: e.clientY, px: pos.x, py: pos.y };
        }}
        onPointerMove={(e) => {
          if (!drag.current) return;
          setPos({ x: drag.current.px + e.clientX - drag.current.x, y: drag.current.py + e.clientY - drag.current.y });
        }}
        onPointerUp={() => (drag.current = null)}
      >
        {img && (
          // eslint-disable-next-line @next/next/no-img-element -- local preview
          <img src={img.src} alt="" draggable={false} className="absolute max-w-none select-none" style={{ left: offset.x, top: offset.y, width: w, height: h }} />
        )}
      </div>
      <input type="range" min={1} max={3} step={0.01} value={zoom} onChange={(e) => setZoom(Number(e.target.value))} className="w-48" aria-label="Zoom" />
    </div>
  );
}
