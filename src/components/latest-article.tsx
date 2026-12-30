"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ChevronRight } from "lucide-react";
import { articleDate, coverUrls, publishedArticles, type ArticleCard } from "@/lib/articles";
import { SUPABASE_ENABLED } from "@/lib/supabase/env";

/** Home: the newest article, with a way to all of them. Nothing until one is published. */
export function LatestArticle() {
  const [article, setArticle] = useState<ArticleCard | null>(null);
  const [cover, setCover] = useState<string | null>(null);

  useEffect(() => {
    if (!SUPABASE_ENABLED) return;
    let cancelled = false;
    (async () => {
      const [latest] = await publishedArticles(1);
      if (cancelled) return;
      setArticle(latest ?? null);
      const url = latest?.cover_path && (await coverUrls([latest]))[latest.cover_path];
      if (!cancelled) setCover(url || null);
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  if (!article) return null;
  return (
    <section className="space-y-2">
      <div className="flex items-end justify-between">
        <h2 className="font-display text-2xl tracking-wide text-navy">Latest news</h2>
        <Link href="/news" className="-my-2 flex h-11 items-center gap-0.5 text-sm font-semibold text-crimson">
          See all <ChevronRight className="size-4" />
        </Link>
      </div>
      <Link href={`/news/${article.id}`} className="block overflow-hidden rounded-xl border border-navy/10 bg-white shadow-sm">
        {article.cover_path && (
          <div className="aspect-[2/1] bg-parchment">
            {cover && (
              // eslint-disable-next-line @next/next/no-img-element -- signed Storage URL
              <img src={cover} alt="" className="size-full object-cover" />
            )}
          </div>
        )}
        <div className="p-4">
          <p className="text-xs font-semibold tracking-wider text-crimson uppercase">{articleDate(article.published_at)}</p>
          <p className="mt-1 font-display text-3xl leading-none text-navy">{article.title}</p>
          {article.summary && <p className="mt-2 text-base text-ink/75">{article.summary}</p>}
        </div>
      </Link>
    </section>
  );
}
