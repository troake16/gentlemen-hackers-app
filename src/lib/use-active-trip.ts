"use client";

import { useEffect, useState } from "react";
import type { Trip } from "@/lib/db";
import { practiceKey } from "@/lib/practice";
import { getSupabase } from "@/lib/supabase/client";
import { SUPABASE_ENABLED } from "@/lib/supabase/env";

const CACHE_KEY = "ghgc-active-trip";

function readCache(): Trip | undefined {
  try {
    const raw = localStorage.getItem(practiceKey(CACHE_KEY));
    return raw ? JSON.parse(raw) : undefined;
  } catch {
    return undefined;
  }
}

/**
 * The active trip row; undefined while loading, null if none (or demo mode).
 * Starts from the last copy this phone saw, so headers and the countdown don't flash empty.
 */
export function useActiveTrip() {
  const [trip, setTrip] = useState<Trip | null | undefined>(SUPABASE_ENABLED ? undefined : null);
  useEffect(() => {
    if (!SUPABASE_ENABLED) return;
    const cached = readCache();
    // eslint-disable-next-line react-hooks/set-state-in-effect -- storage is only readable in the browser
    if (cached) setTrip(cached);
    getSupabase()
      .from("trips")
      .select("*")
      .eq("is_active", true)
      .maybeSingle()
      .then(({ data, error }: { data: unknown; error: unknown }) => {
        if (error) return; // no signal: keep the last copy
        setTrip((data as Trip) ?? null);
        try {
          if (data) localStorage.setItem(practiceKey(CACHE_KEY), JSON.stringify(data));
          else localStorage.removeItem(practiceKey(CACHE_KEY));
        } catch {
          // Storage full or blocked: it just loads next time.
        }
      });
  }, []);
  return trip;
}
