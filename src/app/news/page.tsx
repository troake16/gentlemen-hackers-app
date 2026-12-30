import type { Metadata } from "next";
import { PageHeader } from "@/components/page-header";
import { NewsList } from "./news-list";

export const metadata: Metadata = { title: "News" };

export default function NewsPage() {
  return (
    <div>
      <PageHeader title="News" subtitle="Previews, recaps and stories from the club" />
      <NewsList />
    </div>
  );
}
