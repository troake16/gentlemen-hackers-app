import type { Metadata } from "next";
import Link from "next/link";
import { BookOpen, ChevronRight, MapPin, Navigation } from "lucide-react";
import { CoursePhotos } from "@/components/course-photos";
import { PageHeader } from "@/components/page-header";
import { coursePhotos } from "@/lib/storage";
import { ACTIVE_TRIP } from "@/lib/trip";
import { SUPABASE_ENABLED } from "@/lib/supabase/env";
import { TripSchedule } from "./trip-schedule";
import { tripLogo } from "@/lib/trip-logo";

export const metadata: Metadata = { title: "Trip" };

const maps = (q: string) => ({
  apple: `https://maps.apple.com/?q=${encodeURIComponent(q)}`,
  google: `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(q)}`,
});

export default function TripPage() {
  return (
    <div>
      <PageHeader title={`${ACTIVE_TRIP.year} Trip`} subtitle={ACTIVE_TRIP.name} logo={tripLogo(ACTIVE_TRIP.year)} />
      <div className="px-4 pt-5">
        <Link href="/trip/rules" className="flex items-center gap-3 rounded-xl bg-navy px-4 py-3 font-semibold text-cream">
          <BookOpen className="size-5" /> <span className="flex-1">Rule Book</span> <ChevronRight className="size-5" />
        </Link>
      </div>
      {SUPABASE_ENABLED ? (
        <TripSchedule />
      ) : (
      <section className="space-y-3 px-4 py-5">
        {ACTIVE_TRIP.rounds.map((r) => {
          const m = maps(`${r.course}, MD`);
          return (
            <div key={r.day} className="overflow-hidden rounded-xl border border-navy/10 bg-white shadow-sm">
              <CoursePhotos name={r.course} photos={coursePhotos({ name: r.course })} kicker={r.day} />
              <div className="p-4">
                <p className="text-sm text-ink/60">
                  {r.format} · {r.tees} tees
                </p>
                <div className="mt-3 flex gap-2 text-sm font-semibold">
                  <a href={m.apple} className="flex items-center gap-1 rounded-lg bg-navy px-3 py-2 text-cream">
                    <MapPin className="size-4" /> Apple Maps
                  </a>
                  <a href={m.google} className="flex items-center gap-1 rounded-lg border border-navy px-3 py-2 text-navy">
                    <Navigation className="size-4" /> Google Maps
                  </a>
                </div>
              </div>
            </div>
          );
        })}
        <p className="px-1 text-xs text-ink/50">Tee times, lodging and the Rule Book land here once the admin tools are built.</p>
      </section>
      )}
    </div>
  );
}
