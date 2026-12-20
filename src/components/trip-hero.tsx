"use client";

import { MapPin } from "lucide-react";
import { Countdown } from "@/components/countdown";
import { ACTIVE_TRIP } from "@/lib/trip";
import { useActiveTrip } from "@/lib/use-active-trip";

/** Trip name + countdown, from the admin's trip settings (static fallback in demo mode). */
export function TripHero() {
  const trip = useActiveTrip();
  const year = trip?.year ?? ACTIVE_TRIP.year;
  const name = trip?.name ?? ACTIVE_TRIP.name;
  const target = trip?.first_tee_at ?? ACTIVE_TRIP.firstTeeAt;
  return (
    <>
      <p className="mt-2 flex items-center justify-center gap-1 text-sm text-cream/80">
        <MapPin className="size-4" /> {year} · {name}
      </p>
      <div className="px-5 pt-6 pb-6">
        <p className="mb-2 text-center text-[11px] tracking-[0.25em] text-cream/60 uppercase">Until first tee</p>
        <Countdown target={target} />
      </div>
    </>
  );
}
