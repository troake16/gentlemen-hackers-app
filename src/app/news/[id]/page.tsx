import { Suspense } from "react";
import type { Metadata } from "next";
import { ArticleView } from "./article-view";

export const metadata: Metadata = { title: "News" };

export default function ArticlePage() {
  return (
    <Suspense>
      <ArticleView />
    </Suspense>
  );
}
