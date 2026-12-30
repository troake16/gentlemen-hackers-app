import { Suspense } from "react";
import type { Metadata } from "next";
import { AdminPage } from "@/components/admin/ui";
import { ArticleEditor } from "./article-editor";

export const metadata: Metadata = { title: "Admin · Edit article" };

export default function Page() {
  return (
    <AdminPage title="Edit article" back="/admin/news" realOnly>
      <Suspense>
        <ArticleEditor />
      </Suspense>
    </AdminPage>
  );
}
