"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Loader2, PenLine } from "lucide-react";
import { articleDate, coverUrls, publishedArticles, type ArticleCard } from "@/lib/articles";
import { SUPABASE_ENABLED } from "@/lib/supabase/env";
import { useMe } from "@/lib/use-me";

export function NewsList() {
  const me = useMe();
  const [articles, setArticles] = useState<ArticleCard[] | undefined>(SUPABASE_ENABLED ? undefined : []);
  const [covers, setCovers] = useState<Record<string, string>>({});

  useEffect(() => {
    if (!SUPABASE_ENABLED) return;
    let cancelled = false;
    (async () => {
      const list = await publishedArticles();
      if (cancelled) return;
      setArticles(list);
      const urls = await coverUrls(list);
      if (!cancelled) setCovers(urls);
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  if (articles === undefined) {
    return (
      <p className="flex justify-center py-10 text-ink/50">
        <Loader2 className="size-6 animate-spin" />
      </p>
    );
  }
  return (
    <div className="space-y-3 px-4 py-5">
      {me?.golfer?.role === "admin" && (
        <Link href="/admin/news" className="flex h-12 items-center justify-center gap-2 rounded-xl border border-navy/20 bg-white font-semibold text-navy">
          <PenLine className="size-5" /> Write or edit articles
        </Link>
      )}
      {articles.length === 0 && <p className="py-8 text-center text-ink/60">No articles yet. Check back soon.</p>}
      {articles.map((a) => (
        <Link key={a.id} href={`/news/${a.id}`} className="block overflow-hidden rounded-xl border border-navy/10 bg-white shadow-sm">
          {a.cover_path && (
            <div className="aspect-[2/1] bg-parchment">
              {covers[a.cover_path] && (
                // eslint-disable-next-line @next/next/no-img-element -- signed Storage URL
                <img src={covers[a.cover_path]} alt="" className="size-full object-cover" loading="lazy" />
              )}
            </div>
          )}
          <div className="p-4">
            <p className="text-xs font-semibold tracking-wider text-crimson uppercase">{articleDate(a.published_at)}</p>
            <p className="mt-1 font-display text-3xl leading-none text-navy">{a.title}</p>
            {a.summary && <p className="mt-2 text-base text-ink/75">{a.summary}</p>}
          </div>
        </Link>
      ))}
    </div>
  );
}
