"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { ChevronRight, Plus } from "lucide-react";
import { Button, ErrorText } from "@/components/admin/ui";
import { ARTICLE_CARD_COLUMNS, articleDate, type ArticleCard } from "@/lib/articles";
import { getSupabase } from "@/lib/supabase/client";

export function ArticlesAdmin() {
  const router = useRouter();
  const [articles, setArticles] = useState<ArticleCard[] | undefined>(undefined);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    getSupabase()
      .from("articles")
      .select(ARTICLE_CARD_COLUMNS)
      .order("updated_at", { ascending: false })
      .then(({ data, error }: { data: unknown; error: { message: string } | null }) => {
        if (error) setError(error.message);
        setArticles((data as ArticleCard[] | null) ?? []);
      });
  }, []);

  async function add() {
    setBusy(true);
    setError(null);
    const { data, error } = await getSupabase().from("articles").insert({}).select("id").single();
    if (error) {
      setBusy(false);
      return setError(error.message);
    }
    router.push(`/admin/news/${(data as { id: string }).id}`);
  }

  const drafts = articles?.filter((a) => a.status === "draft") ?? [];
  const published = (articles ?? []).filter((a) => a.status === "published").sort((a, b) => (b.published_at ?? "").localeCompare(a.published_at ?? ""));

  return (
    <div className="space-y-5">
      <Button onClick={add} busy={busy} className="h-12 w-full">
        <Plus className="size-4" /> New article
      </Button>
      <ErrorText error={error} />
      {articles && !error && (
        <>
          <List title="Drafts" empty="No drafts. Only you can see articles here until you publish them." articles={drafts} note={(a) => `Edited ${articleDate(a.updated_at)}`} />
          <List title="Published" empty="Nothing published yet." articles={published} note={(a) => articleDate(a.published_at)} />
        </>
      )}
    </div>
  );
}

function List({ title, empty, articles, note }: { title: string; empty: string; articles: ArticleCard[]; note: (a: ArticleCard) => string }) {
  return (
    <section>
      <h2 className="mb-2 font-display text-2xl tracking-wide text-navy">{title}</h2>
      {articles.length === 0 ? (
        <p className="text-sm text-ink/60">{empty}</p>
      ) : (
        <ul className="divide-y divide-navy/5 overflow-hidden rounded-xl border border-navy/10 bg-white shadow-sm">
          {articles.map((a) => (
            <li key={a.id}>
              <Link href={`/admin/news/${a.id}`} className="flex items-center gap-3 px-4 py-3">
                <div className="min-w-0 flex-1">
                  <p className="truncate font-semibold">{a.title || "Untitled"}</p>
                  <p className="text-xs text-ink/60">{note(a)}</p>
                </div>
                <ChevronRight className="size-5 text-navy/40" />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
