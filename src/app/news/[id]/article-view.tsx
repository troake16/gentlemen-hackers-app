"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { ChevronLeft, ChevronRight, Loader2, PenLine } from "lucide-react";
import { ArticleBody } from "@/components/article-body";
import { articleDate, coverUrls, readMinutes } from "@/lib/articles";
import type { Article } from "@/lib/db";
import { getSupabase } from "@/lib/supabase/client";
import { SUPABASE_ENABLED } from "@/lib/supabase/env";
import { useMe } from "@/lib/use-me";

export function ArticleView() {
  const { id } = useParams<{ id: string }>();
  const me = useMe();
  const [article, setArticle] = useState<Article | null | undefined>(SUPABASE_ENABLED ? undefined : null);
  const [cover, setCover] = useState<string | null>(null);

  useEffect(() => {
    if (!SUPABASE_ENABLED) return;
    let cancelled = false;
    (async () => {
      const { data } = await getSupabase().from("articles").select("*").eq("id", id).maybeSingle();
      if (cancelled) return;
      const a = data as Article | null;
      setArticle(a);
      const url = a?.cover_path && (await coverUrls([a]))[a.cover_path];
      if (!cancelled && url) setCover(url);
    })();
    return () => {
      cancelled = true;
    };
  }, [id]);

  const isAdmin = me?.golfer?.role === "admin";
  const loading = article === undefined || (article?.status === "draft" && me === undefined);
  // The database already hides drafts from golfers. This is for the admin's "view as golfer" preview.
  const shown = article && (article.status === "published" || isAdmin) ? article : null;

  return (
    <div>
      <header className="pt-safe bg-navy text-cream">
        <div className="px-4 pt-3 pb-5">
          <Link href="/news" className="-ml-1 flex h-11 w-fit items-center gap-0.5 pr-3 text-sm font-semibold text-cream/80">
            <ChevronLeft className="size-5" /> All news
          </Link>
          {shown && (
            <>
              <h1 className="font-display text-[2.6rem] leading-[0.95] tracking-wide text-balance">{shown.title || "Untitled"}</h1>
              {shown.summary && <p className="mt-2 text-base text-cream/85">{shown.summary}</p>}
              <p className="mt-3 text-sm text-cream/70">
                {[shown.byline && `By ${shown.byline}`, articleDate(shown.published_at), `${readMinutes(shown.body)} min read`].filter(Boolean).join(" · ")}
              </p>
            </>
          )}
        </div>
        <div className="h-1 bg-crimson" />
      </header>

      {loading ? (
        <p className="flex justify-center py-16 text-ink/50">
          <Loader2 className="size-6 animate-spin" />
        </p>
      ) : !shown ? (
        <p className="px-5 py-16 text-center text-ink/60">This article isn&apos;t available.</p>
      ) : (
        <>
          {isAdmin && (
            <Link href={`/admin/news/${shown.id}`} className={`flex min-h-11 items-center gap-2 px-5 py-2 text-sm font-semibold ${shown.status === "draft" ? "bg-gold/25 text-ink" : "bg-parchment text-navy"}`}>
              <span className="flex-1">{shown.status === "draft" ? "Draft. Only you can see this page." : "Published"}</span>
              <PenLine className="size-4" /> Edit
            </Link>
          )}
          {shown.cover_path && (
            <div className="aspect-[3/2] bg-parchment">
              {cover && (
                // eslint-disable-next-line @next/next/no-img-element -- signed Storage URL
                <img src={cover} alt="" className="size-full object-cover" />
              )}
            </div>
          )}
          <article className="px-5 py-6">
            <ArticleBody text={shown.body} />
          </article>
          {shown.status === "published" && (
            <div className="px-4">
              <Link href="/wall" className="flex h-12 items-center justify-between rounded-xl bg-navy px-4 font-semibold text-cream">
                Talk about it in the Clubhouse <ChevronRight className="size-5" />
              </Link>
            </div>
          )}
        </>
      )}
    </div>
  );
}
