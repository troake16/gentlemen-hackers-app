"use client";

import Image from "next/image";
import { MapPin } from "lucide-react";
import { Countdown } from "@/components/countdown";
import { ACTIVE_TRIP } from "@/lib/trip";
import { useActiveTrip } from "@/lib/use-active-trip";
import { TRIP_LOGOS, tripLogo } from "@/lib/trip-logo";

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
      {TRIP_LOGOS.has(year) && (
        <Image src={tripLogo(year)} alt={`${year} trip logo`} width={112} height={112} className="mx-auto mt-5 size-28 drop-shadow-lg" />
      )}
      <div className="px-5 pt-6 pb-6">
        <p className="mb-2 text-center text-[11px] tracking-[0.25em] text-cream/60 uppercase">Until first tee</p>
        <Countdown target={target} />
      </div>
    </>
  );
}
