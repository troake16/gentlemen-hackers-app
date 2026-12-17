"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const tabs = [
  { href: "/club", label: "Members" },
  { href: "/club/records", label: "Record Book" },
  { href: "/club/archive", label: "Archive" },
  { href: "/club/account", label: "Account" },
];

/** Section switcher under the header of every Club page. */
export function ClubTabs() {
  const pathname = usePathname();
  return (
    <nav className="border-b border-navy/10 bg-cream">
      <ul className="flex justify-between gap-1 overflow-x-auto px-2 py-2">
        {tabs.map(({ href, label }) => {
          const active = pathname === href;
          return (
            <li key={href} className="shrink-0">
              <Link
                href={href}
                aria-current={active ? "page" : undefined}
                className={`block rounded-full px-3 py-1.5 text-sm font-semibold whitespace-nowrap ${
                  active ? "bg-navy text-cream" : "text-navy/70"
                }`}
              >
                {label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
