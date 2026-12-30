import type { Metadata } from "next";
import { AdminPage } from "@/components/admin/ui";
import { ArticlesAdmin } from "./articles-admin";

export const metadata: Metadata = { title: "Admin · News" };

export default function Page() {
  return (
    <AdminPage title="News" realOnly>
      <ArticlesAdmin />
    </AdminPage>
  );
}
