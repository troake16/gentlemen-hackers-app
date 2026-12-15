import type { Metadata } from "next";
import { AdminPage } from "@/components/admin/ui";
import { RoundsAdmin } from "./rounds-admin";

export const metadata: Metadata = { title: "Admin · Rounds & Tee Times" };

export default function Page() {
  return (
    <AdminPage title="Rounds & Tee Times">
      <RoundsAdmin />
    </AdminPage>
  );
}
