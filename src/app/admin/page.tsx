import type { Metadata } from "next";
import Link from "next/link";
import { CalendarRange, ChevronRight, Flag, MapPin, RotateCcw, Shield, Users } from "lucide-react";
import { AdminPage } from "@/components/admin/ui";
import { AsOfPicker } from "@/components/as-of";
import { ViewAsPicker } from "@/components/view-as";

export const metadata: Metadata = { title: "Admin" };

const sections = [
  { href: "/admin/golfers", label: "Golfers", desc: "Names, login emails, roles and bios", icon: Users },
  { href: "/admin/teams", label: "Teams", desc: "Team names, colors, crests, captains and rosters", icon: Shield },
  { href: "/admin/rounds", label: "Rounds & Tee Times", desc: "Courses, tee times, groups and Saturday/Sunday matchups", icon: Flag },
  { href: "/admin/courses", label: "Courses", desc: "Courses and tees with par for every hole", icon: MapPin },
  { href: "/admin/trips", label: "Trips", desc: "Dates, first tee, lodging, champions and MVPs", icon: CalendarRange },
  { href: "/admin/reset", label: "Start Fresh", desc: "Testing: clear this trip's scores, matchups or rosters", icon: RotateCcw },
];

export default function AdminHome() {
  return (
    <AdminPage title="Admin">
      <div className="space-y-3">
        {sections.map(({ href, label, desc, icon: Icon }) => (
          <Link key={href} href={href} className="flex items-center gap-3 rounded-xl border border-navy/10 bg-white p-4 shadow-sm">
            <Icon className="size-6 text-crimson" />
            <div className="flex-1">
              <p className="font-semibold text-navy">{label}</p>
              <p className="text-sm text-ink/60">{desc}</p>
            </div>
            <ChevronRight className="size-5 text-navy/40" />
          </Link>
        ))}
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
