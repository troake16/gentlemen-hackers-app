"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { ImagePlus, Loader2, MessageCircle, Radio, Send, Trash2, X } from "lucide-react";
import { Avatar } from "@/components/avatar";
import { golferName, type Golfer } from "@/lib/db";
import { getSupabase } from "@/lib/supabase/client";
import { useMe } from "@/lib/use-me";

interface Post {
  id: string;
  author_id: string | null;
  body: string | null;
  image_path: string | null;
  kind: string;
  created_at: string;
}
interface Reaction {
  post_id: string;
  golfer_id: string;
  emoji: string;
}
interface Comment {
  id: string;
  post_id: string;
  author_id: string;
  body: string;
  created_at: string;
}

const EMOJI = ["🔥", "😂", "⛳", "💀", "🍺"];
const PAGE = 40;

function ago(iso: string) {
  const s = (Date.now() - new Date(iso).getTime()) / 1000;
  if (s < 60) return "now";
  if (s < 3600) return `${Math.floor(s / 60)}m`;
  if (s < 86400) return `${Math.floor(s / 3600)}h`;
  return new Date(iso).toLocaleDateString([], { month: "short", day: "numeric" });
}

/** Shrink a photo before upload so the wall stays fast on the course. */
async function shrink(file: File, max = 1600): Promise<Blob> {
  const bmp = await createImageBitmap(file);
  const k = Math.min(1, max / Math.max(bmp.width, bmp.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bmp.width * k);
  canvas.height = Math.round(bmp.height * k);
  canvas.getContext("2d")!.drawImage(bmp, 0, 0, canvas.width, canvas.height);
  return new Promise((resolve) => canvas.toBlob((b) => resolve(b!), "image/jpeg", 0.85));
}

export function Wall() {
  const me = useMe();
  const [posts, setPosts] = useState<Post[] | undefined>(undefined);
  const [reactions, setReactions] = useState<Reaction[]>([]);
  const [comments, setComments] = useState<Comment[]>([]);
  const [golfers, setGolfers] = useState<Golfer[]>([]);
  const [images, setImages] = useState<Record<string, string>>({});
  const [open, setOpen] = useState<string | null>(null);

  const load = useCallback(async () => {
    const s = getSupabase();
    const { data } = await s.from("posts").select("*").order("created_at", { ascending: false }).limit(PAGE);
    const list = (data as Post[]) ?? [];
    const ids = list.map((p) => p.id);
    const [{ data: r }, { data: c }, { data: g }] = await Promise.all([
      s.from("post_reactions").select("*").in("post_id", ids),
      s.from("post_comments").select("*").in("post_id", ids).order("created_at"),
      s.from("golfers").select("*"),
    ]);
    const paths = list.map((p) => p.image_path).filter((p): p is string => !!p);
    if (paths.length) {
      const { data: signed } = await s.storage.from("photos").createSignedUrls(paths, 60 * 60 * 24);
      setImages(Object.fromEntries((signed ?? []).map((x: { path: string | null; signedUrl: string }) => [x.path ?? "", x.signedUrl])));
    }
    setPosts(list);
    setReactions((r as Reaction[]) ?? []);
    setComments((c as Comment[]) ?? []);
    setGolfers((g as Golfer[]) ?? []);
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- initial fetch
    load();
    const s = getSupabase();
    const channel = s
      .channel("wall")
      .on("postgres_changes", { event: "*", schema: "public", table: "posts" }, () => load())
      .on("postgres_changes", { event: "*", schema: "public", table: "post_reactions" }, () => load())
      .on("postgres_changes", { event: "*", schema: "public", table: "post_comments" }, () => load())
      .subscribe();
    return () => {
      s.removeChannel(channel);
    };
  }, [load]);

  const author = (id: string | null) => golfers.find((g) => g.id === id);
  const myId = me?.golfer?.id;
  const canPost = me?.golfer && me.golfer.role !== "spectator";

  async function react(postId: string, emoji: string) {
    if (!myId || !canPost) return;
    const s = getSupabase();
    const mine = reactions.some((r) => r.post_id === postId && r.golfer_id === myId && r.emoji === emoji);
    setReactions((rs) => (mine ? rs.filter((r) => !(r.post_id === postId && r.golfer_id === myId && r.emoji === emoji)) : [...rs, { post_id: postId, golfer_id: myId, emoji }]));
    if (mine) await s.from("post_reactions").delete().match({ post_id: postId, golfer_id: myId, emoji });
    else await s.from("post_reactions").insert({ post_id: postId, golfer_id: myId, emoji });
  }

  if (posts === undefined) {
    return (
      <p className="flex justify-center py-10 text-ink/50">
        <Loader2 className="size-6 animate-spin" />
      </p>
    );
  }

  return (
    <div className="space-y-3 px-4 py-4">
      {canPost && <Composer golferId={myId!} onPosted={load} />}
      {posts.length === 0 && <p className="py-8 text-center text-ink/50">Nothing yet. Start the trash talk.</p>}
      {posts.map((p) => {
        const a = author(p.author_id);
        const isUpdate = p.kind === "score_update";
        const pc = comments.filter((c) => c.post_id === p.id);
        return (
          <article key={p.id} className={`rounded-xl border p-3 shadow-sm ${isUpdate ? "border-crimson/30 bg-crimson/5" : "border-navy/10 bg-white"}`}>
            <header className="flex items-center gap-2">
              {isUpdate ? (
                <span className="flex size-9 items-center justify-center rounded-full bg-crimson text-cream">
                  <Radio className="size-4" />
                </span>
              ) : (
                a && (
                  <Link href={`/golfer/${a.id}`}>
                    <Avatar golfer={a} size={36} />
                  </Link>
                )
              )}
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold">{isUpdate ? "Score Update" : a ? golferName(a) : p.author_id ? "Member" : "The Club"}</p>
                <p className="text-[11px] text-ink/50">{ago(p.created_at)}</p>
              </div>
              {(p.author_id === myId || me?.golfer?.role === "admin") && !isUpdate && (
                <button
                  aria-label="Delete post"
                  className="text-ink/30"
                  onClick={async () => {
                    await getSupabase().from("posts").delete().eq("id", p.id);
                    load();
                  }}
                >
                  <Trash2 className="size-4" />
                </button>
              )}
            </header>
            {p.body && <p className={`mt-2 whitespace-pre-line ${isUpdate ? "font-semibold text-navy" : ""}`}>{p.body}</p>}
            {p.image_path && images[p.image_path] && (
              // eslint-disable-next-line @next/next/no-img-element -- signed Storage URL
              <img src={images[p.image_path]} alt="" className="mt-2 w-full rounded-lg object-cover" loading="lazy" />
            )}
            <footer className="mt-2 flex flex-wrap items-center gap-1.5">
              {EMOJI.map((e) => {
                const n = reactions.filter((r) => r.post_id === p.id && r.emoji === e).length;
                const mine = reactions.some((r) => r.post_id === p.id && r.emoji === e && r.golfer_id === myId);
                return (
                  <button
                    key={e}
                    onClick={() => react(p.id, e)}
                    className={`rounded-full px-2 py-0.5 text-sm ${mine ? "bg-navy text-cream" : n ? "bg-parchment" : "bg-parchment/50 opacity-60"}`}
                  >
                    {e}
                    {n > 0 && <span className="ml-0.5 text-xs">{n}</span>}
                  </button>
                );
              })}
              <button onClick={() => setOpen(open === p.id ? null : p.id)} className="ml-auto flex items-center gap-1 text-xs font-semibold text-navy/70">
                <MessageCircle className="size-4" /> {pc.length || ""}
              </button>
            </footer>
            {(open === p.id || pc.length > 0) && (
              <Comments
                postId={p.id}
                comments={open === p.id ? pc : pc.slice(-2)}
                golfers={golfers}
                canPost={!!canPost}
                myId={myId}
                expanded={open === p.id}
                onExpand={() => setOpen(p.id)}
                total={pc.length}
                onPosted={load}
              />
            )}
          </article>
        );
      })}
    </div>
  );
}

function Composer({ golferId, onPosted }: { golferId: string; onPosted: () => void }) {
  const [body, setBody] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function post() {
    if (!body.trim() && !file) return;
    setBusy(true);
    setError(null);
    const s = getSupabase();
    let image_path: string | null = null;
    if (file) {
      const path = `wall/${golferId}/${Date.now()}.jpg`;
      const { error } = await s.storage.from("photos").upload(path, await shrink(file), { contentType: "image/jpeg" });
      if (error) {
        setBusy(false);
        return setError(error.message);
      }
      image_path = path;
    }
    const { data: trip } = await s.from("trips").select("id").eq("is_active", true).maybeSingle();
    const { error } = await s.from("posts").insert({ author_id: golferId, body: body.trim() || null, image_path, trip_id: (trip as { id: string } | null)?.id ?? null });
    setBusy(false);
    if (error) return setError(error.message);
    setBody("");
    setFile(null);
    onPosted();
  }

  return (
    <div className="rounded-xl border border-navy/10 bg-white p-3 shadow-sm">
      <textarea
        rows={2}
        value={body}
        onChange={(e) => setBody(e.target.value)}
        placeholder="Talk your trash…"
        className="w-full resize-none rounded-lg bg-parchment/50 px-3 py-2 focus:outline-none"
      />
      {file && (
        <p className="mt-1 flex items-center gap-1 text-xs text-ink/60">
          📷 {file.name}
          <button aria-label="Remove photo" onClick={() => setFile(null)}>
            <X className="size-3" />
          </button>
        </p>
      )}
      {error && <p className="mt-1 text-xs text-crimson">{error}</p>}
      <div className="mt-2 flex items-center justify-between">
        <label className="flex cursor-pointer items-center gap-1 text-sm font-semibold text-navy">
          <ImagePlus className="size-5" /> Photo
          <input type="file" accept="image/*" className="hidden" onChange={(e) => e.target.files?.[0] && setFile(e.target.files[0])} />
        </label>
        <button onClick={post} disabled={busy || (!body.trim() && !file)} className="flex items-center gap-1 rounded-lg bg-crimson px-4 py-1.5 text-sm font-semibold text-cream disabled:opacity-50">
          {busy ? <Loader2 className="size-4 animate-spin" /> : <Send className="size-4" />} Post
        </button>
      </div>
    </div>
  );
}

function Comments({
  postId,
  comments,
  golfers,
  canPost,
  myId,
  expanded,
  onExpand,
  total,
  onPosted,
}: {
  postId: string;
  comments: Comment[];
  golfers: Golfer[];
  canPost: boolean;
  myId?: string;
  expanded: boolean;
  onExpand: () => void;
  total: number;
  onPosted: () => void;
}) {
  const [text, setText] = useState("");
  async function send() {
    if (!text.trim() || !myId) return;
    await getSupabase().from("post_comments").insert({ post_id: postId, author_id: myId, body: text.trim() });
    setText("");
    onPosted();
  }
  return (
    <div className="mt-2 space-y-1.5 border-t border-navy/5 pt-2">
      {!expanded && total > comments.length && (
        <button onClick={onExpand} className="text-xs text-ink/50">
          View all {total} comments
        </button>
      )}
      {comments.map((c) => {
        const g = golfers.find((x) => x.id === c.author_id);
        return (
          <p key={c.id} className="text-sm">
            <span className="font-semibold">{g ? golferName(g) : "Member"}</span> {c.body}
          </p>
        );
      })}
      {expanded && canPost && (
        <div className="flex gap-2">
          <input
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && send()}
            placeholder="Add a comment"
            className="flex-1 rounded-lg bg-parchment/50 px-3 py-1.5 text-sm focus:outline-none"
          />
          <button onClick={send} aria-label="Send comment" className="text-crimson">
            <Send className="size-4" />
          </button>
        </div>
      )}
    </div>
  );
}
