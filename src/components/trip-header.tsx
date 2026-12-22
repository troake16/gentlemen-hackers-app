"use client";

import { PageHeader } from "@/components/page-header";
import { SUPABASE_ENABLED } from "@/lib/supabase/env";
import { DEMO_TRIP } from "@/lib/trip";
import { tripLogo } from "@/lib/trip-logo";
import { useActiveTrip } from "@/lib/use-active-trip";

/** Page header carrying the active trip's logo. Without a `title`, it's the trip's own year and name. */
export function TripHeader({ title, subtitle }: { title?: string; subtitle?: string }) {
  const active = useActiveTrip();
  const trip = SUPABASE_ENABLED ? active : DEMO_TRIP;
  return <PageHeader title={title ?? (trip ? `${trip.year} Trip` : "Trip")} subtitle={subtitle ?? trip?.name ?? "\u00a0"} logo={trip ? tripLogo(trip.year) : "/brand/crest.png"} />;
}
