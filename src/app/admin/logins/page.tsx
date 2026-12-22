import type { Metadata } from "next";
import { AdminPage } from "@/components/admin/ui";
import { LoginsAdmin } from "./logins-admin";

export const metadata: Metadata = { title: "Admin · Logins" };

export default function Page() {
  return (
    <AdminPage title="Logins" realOnly>
      <LoginsAdmin />
    </AdminPage>
  );
}
