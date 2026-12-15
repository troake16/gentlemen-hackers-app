import type { Metadata } from "next";
import { AdminPage } from "@/components/admin/ui";
import { TeamsAdmin } from "./teams-admin";

export const metadata: Metadata = { title: "Admin · Teams" };

export default function Page() {
  return (
    <AdminPage title="Teams">
      <TeamsAdmin />
    </AdminPage>
  );
}
