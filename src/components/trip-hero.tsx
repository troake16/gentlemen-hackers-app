"use client";

import { MapPin } from "lucide-react";
import { Countdown } from "@/components/countdown";
import { SUPABASE_ENABLED } from "@/lib/supabase/env";
import { DEMO_TRIP } from "@/lib/trip";
import { useActiveTrip } from "@/lib/use-active-trip";

/** Trip name + countdown, from the admin's trip settings. Holds its space while the trip loads. */
export function TripHero() {
  const active = useActiveTrip();
  const trip = SUPABASE_ENABLED ? active : { year: DEMO_TRIP.year, name: DEMO_TRIP.name, first_tee_at: DEMO_TRIP.firstTeeAt };
  return (
    <>
      <p className="mt-2 flex min-h-5 items-center justify-center gap-1 text-sm text-cream/80">
        {trip && (
          <>
            <MapPin className="size-4" /> {trip.year} · {trip.name}
          </>
        )}
      </p>
      <div className="min-h-[8.5rem] px-5 pt-6 pb-6">
        {trip?.first_tee_at && (
          <>
            <p className="mb-2 text-center text-[11px] tracking-[0.25em] text-cream/60 uppercase">Until first tee</p>
            <Countdown target={trip.first_tee_at} />
          </>
        )}
      </div>
    </>
  );
}
