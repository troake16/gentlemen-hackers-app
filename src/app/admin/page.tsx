import type { Metadata } from "next";
import { AdminPage } from "@/components/admin/ui";
import { AsOfPicker } from "@/components/as-of";
import { PracticeCard } from "@/components/practice";
import { ViewAsPicker } from "@/components/view-as";
import { AdminSections } from "./sections";

export const metadata: Metadata = { title: "Admin" };

export default function AdminHome() {
  return (
    <AdminPage title="Admin">
      <div className="space-y-3">
        <PracticeCard />
        <AdminSections />
        <div className="rounded-xl border border-navy/10 bg-white p-4 shadow-sm">
          <p className="font-semibold text-navy">See what golfers see</p>
          <p className="mb-3 text-sm text-ink/60">Preview the app as any golfer or a spectator, without admin controls, or as it will look on a given day of the trip. You can use both at once.</p>
          <div className="flex flex-wrap gap-2">
            <ViewAsPicker />
            <AsOfPicker />
          </div>
        </div>
      </div>
    </AdminPage>
  );
}
