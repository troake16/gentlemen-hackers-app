import type { Metadata } from "next";
import { AdminPage } from "@/components/admin/ui";
import { TripsAdmin } from "./trips-admin";

export const metadata: Metadata = { title: "Admin · Trips" };

export default function Page() {
  return (
    <AdminPage title="Trips">
      <TripsAdmin />
    </AdminPage>
  );
}
