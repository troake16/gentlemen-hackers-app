import type { Metadata } from "next";
import { AdminPage } from "@/components/admin/ui";
import { CoursesAdmin } from "./courses-admin";

export const metadata: Metadata = { title: "Admin · Courses" };

export default function Page() {
  return (
    <AdminPage title="Courses" realOnly>
      <CoursesAdmin />
    </AdminPage>
  );
}
