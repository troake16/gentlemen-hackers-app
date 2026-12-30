"use client";

import Link from "next/link";
import { CalendarRange, ChevronRight, Flag, LogIn, MapPin, Newspaper, RotateCcw, Shield, Users } from "lucide-react";
import { usePracticing } from "@/lib/practice";

const sections = [
  { href: "/admin/golfers", label: "Golfers", desc: "Names, login emails, roles and bios", icon: Users, realOnly: true },
  { href: "/admin/logins", label: "Logins", desc: "Who has signed in, and when they last used the app", icon: LogIn, realOnly: true },
  { href: "/admin/news", label: "News", desc: "Write articles, then publish them to the club", icon: Newspaper, realOnly: true },
  { href: "/admin/teams", label: "Teams", desc: "Team names, colors, crests, captains and rosters", icon: Shield },
  { href: "/admin/rounds", label: "Rounds & Tee Times", desc: "Courses, tee times, groups and Saturday/Sunday matchups", icon: Flag },
  { href: "/admin/courses", label: "Courses", desc: "Courses and tees with par for every hole", icon: MapPin, realOnly: true },
  { href: "/admin/trips", label: "Trips", desc: "Dates, first tee, lodging, champions and MVPs", icon: CalendarRange },
  { href: "/admin/reset", label: "Start Fresh", desc: "Clear this trip's scores, matchups or rosters", icon: RotateCcw },
];

export function AdminSections() {
  const practicing = usePracticing();
  return sections
    .filter((s) => !(practicing && s.realOnly))
    .map(({ href, label, desc, icon: Icon }) => (
      <Link key={href} href={href} className="flex items-center gap-3 rounded-xl border border-navy/10 bg-white p-4 shadow-sm">
        <Icon className="size-6 text-crimson" />
        <div className="flex-1">
          <p className="font-semibold text-navy">{label}</p>
          <p className="text-sm text-ink/60">{desc}</p>
        </div>
        <ChevronRight className="size-5 text-navy/40" />
      </Link>
    ));
}
