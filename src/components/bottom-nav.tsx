"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { CalendarDays, Home, MessageSquare, Trophy, Users } from "lucide-react";

const tabs = [
  { href: "/", label: "Home", icon: Home },
  { href: "/leaderboard", label: "Leaderboard", icon: Trophy },
  { href: "/trip", label: "Trip", icon: CalendarDays },
  { href: "/wall", label: "Clubhouse", icon: MessageSquare },
  { href: "/club", label: "Club", icon: Users },
];

export function BottomNav() {
  const pathname = usePathname();
  if (pathname.startsWith("/login")) return null;
  return (
    <nav className="pb-safe fixed inset-x-0 bottom-0 z-20 border-t border-navy/15 bg-cream/95 backdrop-blur">
      <ul className="mx-auto flex max-w-md justify-around pt-2">
        {tabs.map(({ href, label, icon: Icon }) => {
          const active = href === "/" ? pathname === "/" : pathname.startsWith(href);
          return (
            <li key={href}>
              <Link
                href={href}
                className={`flex w-16 flex-col items-center gap-0.5 text-[11px] font-medium ${
                  active ? "text-crimson" : "text-navy/60"
                }`}
              >
                <Icon className="size-6" strokeWidth={active ? 2.4 : 1.8} />
                {label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
