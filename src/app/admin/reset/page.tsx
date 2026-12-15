import type { Metadata } from "next";
import { AdminPage } from "@/components/admin/ui";
import { ResetAdmin } from "./reset-admin";

export const metadata: Metadata = { title: "Admin · Start Fresh" };

export default function Page() {
  return (
    <AdminPage title="Start Fresh">
      <ResetAdmin />
    </AdminPage>
  );
}
