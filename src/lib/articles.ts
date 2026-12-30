import type { Article } from "@/lib/db";
import { getSupabase } from "@/lib/supabase/client";

/** Everything but the body, for lists and cards. */
export type ArticleCard = Omit<Article, "body" | "created_at">;
export const ARTICLE_CARD_COLUMNS = "id, title, summary, byline, cover_path, status, published_at, updated_at";

/** Published articles, newest first. Empty without signal, or before the articles migration. */
export async function publishedArticles(limit = 100): Promise<ArticleCard[]> {
  const { data } = await getSupabase()
    .from("articles")
    .select(ARTICLE_CARD_COLUMNS)
    .eq("status", "published")
    .order("published_at", { ascending: false })
    .limit(limit);
  return (data as ArticleCard[] | null) ?? [];
}

/** Signed URLs for cover photos, keyed by path. */
export async function coverUrls(articles: Pick<Article, "cover_path">[]): Promise<Record<string, string>> {
  const paths = articles.map((a) => a.cover_path).filter((p): p is string => !!p);
  if (!paths.length) return {};
  const { data } = await getSupabase().storage.from("photos").createSignedUrls(paths, 60 * 60 * 24);
  return Object.fromEntries((data ?? []).flatMap((x: { path: string | null; signedUrl: string }) => (x.path && x.signedUrl ? [[x.path, x.signedUrl]] : [])));
}

export const articleDate = (iso: string | null) => (iso ? new Date(iso).toLocaleDateString([], { month: "long", day: "numeric", year: "numeric" }) : "");

/** Reading time at 220 words a minute, never less than one. */
export const readMinutes = (body: string) => Math.max(1, Math.round(body.trim().split(/\s+/).length / 220));
