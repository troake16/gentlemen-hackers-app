"use client";

import { useEffect, useState } from "react";
import type { Trip } from "@/lib/db";
import { getSupabase } from "@/lib/supabase/client";
import { SUPABASE_ENABLED } from "@/lib/supabase/env";

/** The active trip row; undefined while loading, null if none (or demo mode). */
export function useActiveTrip() {
  const [trip, setTrip] = useState<Trip | null | undefined>(undefined);
  useEffect(() => {
    if (!SUPABASE_ENABLED) return;
    getSupabase()
      .from("trips")
      .select("*")
      .eq("is_active", true)
      .maybeSingle()
      .then(({ data }: { data: unknown }) => setTrip((data as Trip) ?? null));
  }, []);
  return trip;
}
