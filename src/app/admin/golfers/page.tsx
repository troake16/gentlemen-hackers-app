import type { Metadata } from "next";
import { AdminPage } from "@/components/admin/ui";
import { GolfersAdmin } from "./golfers-admin";

export const metadata: Metadata = { title: "Admin · Golfers" };

export default function Page() {
  return (
    <AdminPage title="Golfers" realOnly>
      <GolfersAdmin />
    </AdminPage>
  );
}
