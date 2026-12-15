import type { Metadata } from "next";
import Image from "next/image";
import { AccountCard } from "@/components/account-card";
import { ClubRoster } from "@/components/club-roster";
import { PageHeader } from "@/components/page-header";
import { PushCard } from "@/components/push-card";

export const metadata: Metadata = { title: "Club" };

const PAST_TRIPS = [
  { year: 2026, name: "Ocean City, MD" },
  { year: 2025, name: "Myrtle Beach, SC" },
  { year: 2024, name: "Ocean City, MD" },
  { year: 2023, name: "Ocean City, MD" },
];

export default function ClubPage() {
  return (
    <div>
      <PageHeader title="The Club" subtitle="Members, trophy room and trip archive" />
      <section className="px-4 pt-5">
        <AccountCard />
        <div className="mt-3">
          <PushCard />
        </div>
      </section>
      <ClubRoster />
      <section className="px-4 py-5">
        <h2 className="font-display text-2xl tracking-wide text-navy">Trip Archive</h2>
        <div className="mt-3 grid grid-cols-2 gap-3">
          {PAST_TRIPS.map((t) => (
            <div key={t.year} className="overflow-hidden rounded-xl border border-navy/10 bg-white shadow-sm">
              <Image src={`/brand/trips/${t.year}.png`} alt={`${t.year} trip logo`} width={320} height={320} className="aspect-square w-full object-cover" />
              <div className="px-3 py-2">
                <p className="font-display text-xl text-navy">{t.year}</p>
                {t.name && <p className="text-xs text-ink/60">{t.name}</p>}
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
