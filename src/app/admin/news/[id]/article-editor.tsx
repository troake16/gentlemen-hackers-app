"use client";

import { useParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Eye, ImagePlus, Loader2, Send, X } from "lucide-react";
import { Button, ErrorText, Field, inputCls } from "@/components/admin/ui";
import { articleDate, coverUrls } from "@/lib/articles";
import type { Article } from "@/lib/db";
import { shrinkImage } from "@/lib/image";
import { getSupabase } from "@/lib/supabase/client";

type Form = Pick<Article, "title" | "summary" | "byline" | "body" | "cover_path">;
const toForm = (a: Article): Form => ({ title: a.title, summary: a.summary, byline: a.byline, body: a.body, cover_path: a.cover_path });

/** Unsaved typing is kept on this phone, so leaving the page or losing signal doesn't lose it. */
const unsavedKey = (id: string) => `ghgc-article:${id}`;
function readUnsaved(id: string): Form | null {
  try {
    const raw = localStorage.getItem(unsavedKey(id));
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}
function writeUnsaved(id: string, form: Form | null) {
  try {
    if (form) localStorage.setItem(unsavedKey(id), JSON.stringify(form));
    else localStorage.removeItem(unsavedKey(id));
  } catch {
    // Storage full or blocked: Save still works.
  }
}

export function ArticleEditor() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const [article, setArticle] = useState<Article | null | undefined>(undefined);
  const [form, setForm] = useState<Form | null>(null);
  const [restored, setRestored] = useState(false);
  const [cover, setCover] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const { data, error } = await getSupabase().from("articles").select("*").eq("id", id).maybeSingle();
      if (cancelled) return;
      if (error) setError(error.message);
      const a = data as Article | null;
      const unsaved = a && readUnsaved(id);
      setArticle(a);
      setForm(unsaved ?? (a && toForm(a)));
      setRestored(!!unsaved);
    })();
    return () => {
      cancelled = true;
    };
  }, [id]);

  const coverPath = form?.cover_path ?? null;
  useEffect(() => {
    if (!coverPath) return;
    let cancelled = false;
    coverUrls([{ cover_path: coverPath }]).then((urls) => !cancelled && setCover(urls[coverPath] ?? null));
    return () => {
      cancelled = true;
    };
  }, [coverPath]);

  if (article === undefined) {
    return (
      <p className="flex justify-center py-10 text-ink/50">
        <Loader2 className="size-6 animate-spin" />
      </p>
    );
  }
  if (!article || !form) return error ? <ErrorText error={error} /> : <p className="py-10 text-center text-ink/60">Article not found.</p>;

  const isDraft = article.status === "draft";
  const dirty = JSON.stringify(form) !== JSON.stringify(toForm(article));

  function set<K extends keyof Form>(key: K, value: Form[K]) {
    const next = { ...form!, [key]: value };
    setForm(next);
    setDone(null);
    writeUnsaved(id, next);
  }

  /** Saves the form, and optionally moves the article between draft and published. */
  async function save(status: Article["status"] = article!.status): Promise<boolean> {
    setError(null);
    setDone(null);
    if (status === "published" && !form!.title.trim()) {
      setError("Give it a title first.");
      return false;
    }
    const oldCover = article!.cover_path;
    const { data, error } = await getSupabase()
      .from("articles")
      .update({
        title: form!.title.trim(),
        summary: form!.summary?.trim() || null,
        byline: form!.byline?.trim() || null,
        body: form!.body,
        cover_path: form!.cover_path,
        status,
      })
      .eq("id", id)
      .select("*")
      .single();
    if (error) {
      setError(error.message);
      return false;
    }
    const saved = data as Article;
    setArticle(saved);
    setForm(toForm(saved));
    setRestored(false);
    writeUnsaved(id, null);
    if (oldCover && oldCover !== saved.cover_path) await getSupabase().storage.from("photos").remove([oldCover]);
    return true;
  }

  async function run(name: string, fn: () => Promise<void>) {
    setBusy(name);
    try {
      await fn();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(null);
    }
  }

  const upload = (file: File) =>
    run("cover", async () => {
      setError(null);
      const path = `articles/${id}/${Date.now()}.jpg`;
      const { error } = await getSupabase().storage.from("photos").upload(path, (await shrinkImage(file)).blob, { contentType: "image/jpeg" });
      if (error) return setError(error.message);
      set("cover_path", path);
    });

  const publish = () => {
    const again = !!article.published_at;
    const ask = again
      ? "Publish this again? Everyone will be able to read it, and its Clubhouse post comes back. No new notification goes out."
      : "Publish this article? Everyone will be able to read it, and it gets posted in the Clubhouse with a notification.";
    if (!window.confirm(ask)) return;
    run("publish", async () => {
      if (await save("published")) setDone(again ? "Published again." : "Published and posted in the Clubhouse.");
    });
  };

  const unpublish = () => {
    if (!window.confirm("Move this back to draft? Golfers won't be able to read it, and its Clubhouse post is hidden until you publish it again.")) return;
    run("unpublish", async () => {
      if (await save("draft")) setDone("Back to draft. Only you can see it now.");
    });
  };

  const remove = () => {
    if (!window.confirm(isDraft && !article.published_at ? "Delete this draft for good?" : "Delete this article for good? Its Clubhouse post and the comments on it go too.")) return;
    run("delete", async () => {
      const { error } = await getSupabase().from("articles").delete().eq("id", id);
      if (error) return setError(error.message);
      writeUnsaved(id, null);
      if (article.cover_path) await getSupabase().storage.from("photos").remove([article.cover_path]);
      router.push("/admin/news");
    });
  };

  return (
    <div className="space-y-4">
      <p className={`rounded-lg px-3 py-2 text-sm font-semibold ${isDraft ? "bg-gold/25 text-ink" : "bg-emerald-50 text-emerald-900"}`}>
        {isDraft ? "Draft. Only you can see it." : `Published ${articleDate(article.published_at)}. Saved changes show right away.`}
      </p>
      {restored && (
        <div className="flex items-center gap-3 text-sm text-ink/70">
          <span className="flex-1">Brought back changes you hadn&apos;t saved.</span>
          <button
            className="h-11 font-semibold text-crimson"
            onClick={() => {
              writeUnsaved(id, null);
              setForm(toForm(article));
              setRestored(false);
            }}
          >
            Discard them
          </button>
        </div>
      )}
      <Field label="Title">
        <input className={inputCls} value={form.title} onChange={(e) => set("title", e.target.value)} />
      </Field>
      <Field label="Summary" hint="One or two lines. Shown under the title, on Home and in the Clubhouse post.">
        <textarea rows={2} className={inputCls} value={form.summary ?? ""} onChange={(e) => set("summary", e.target.value)} />
      </Field>
      <Field label="By" hint="Optional.">
        <input className={inputCls} value={form.byline ?? ""} onChange={(e) => set("byline", e.target.value)} />
      </Field>

      <div>
        <p className="mb-1 text-xs font-semibold tracking-wider text-navy/70 uppercase">Cover photo</p>
        {coverPath ? (
          <div className="relative overflow-hidden rounded-xl bg-parchment">
            {/* eslint-disable-next-line @next/next/no-img-element -- signed Storage URL */}
            <div className="aspect-[3/2]">{cover && <img src={cover} alt="" className="size-full object-cover" />}</div>
            <button
              type="button"
              aria-label="Remove cover photo"
              onClick={() => {
                setCover(null);
                set("cover_path", null);
              }}
              className="absolute top-2 right-2 flex size-11 items-center justify-center rounded-full bg-black/50 text-cream"
            >
              <X className="size-5" />
            </button>
          </div>
        ) : (
          <label className="flex h-12 cursor-pointer items-center justify-center gap-2 rounded-lg border border-dashed border-navy/30 text-sm font-semibold text-navy">
            {busy === "cover" ? <Loader2 className="size-5 animate-spin" /> : <ImagePlus className="size-5" />} Add a photo
            <input type="file" accept="image/*" className="hidden" disabled={!!busy} onChange={(e) => e.target.files?.[0] && upload(e.target.files[0])} />
          </label>
        )}
      </div>

      <Field
        label="Article"
        hint="Blank line = new paragraph. Start a line with # for a heading, ## for a subheading, - for bullets, > for a quote, ! for a callout. **Bold**, *italic*, [link text](https://...)."
      >
        <textarea rows={18} className={inputCls} value={form.body} onChange={(e) => set("body", e.target.value)} />
      </Field>

      <ErrorText error={error} />
      {done && <p className="text-sm font-semibold text-emerald-800">{done}</p>}
      <div className="grid grid-cols-2 gap-2">
        <Button
          variant={isDraft ? "ghost" : "primary"}
          className="h-12"
          busy={busy === "save"}
          disabled={!!busy || !dirty}
          onClick={() => run("save", async () => void ((await save()) && setDone("Saved.")))}
        >
          {isDraft ? "Save draft" : "Save changes"}
        </Button>
        <Button
          variant="ghost"
          className="h-12"
          busy={busy === "view"}
          disabled={!!busy}
          onClick={() => run("view", async () => void ((!dirty || (await save())) && router.push(`/news/${id}`)))}
        >
          <Eye className="size-4" /> {isDraft ? "Preview" : "View"}
        </Button>
      </div>
      {isDraft && (
        <Button className="h-12 w-full" busy={busy === "publish"} disabled={!!busy} onClick={publish}>
          <Send className="size-4" /> Publish
        </Button>
      )}
      <div className="flex gap-2 border-t border-navy/10 pt-4">
        {!isDraft && (
          <Button variant="ghost" className="h-11 flex-1" busy={busy === "unpublish"} disabled={!!busy} onClick={unpublish}>
            Move back to draft
          </Button>
        )}
        <Button variant="danger" className="h-11 flex-1" busy={busy === "delete"} disabled={!!busy} onClick={remove}>
          Delete
        </Button>
      </div>
    </div>
  );
}
