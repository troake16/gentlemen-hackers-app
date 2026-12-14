"use client";

import { useEffect, useState } from "react";
import { getSupabase } from "@/lib/supabase/client";
import { SUPABASE_ENABLED } from "@/lib/supabase/env";

export interface Me {
  email: string;
  golfer: { id: string; first_name: string; last_name: string; nickname: string | null; role: "admin" | "member" | "spectator" } | null;
}

/** The signed-in user and their golfer profile. `golfer` is null if their email isn't on the roster. */
export function useMe() {
  const [me, setMe] = useState<Me | null | undefined>(undefined);
  useEffect(() => {
    if (!SUPABASE_ENABLED) return;
    const supabase = getSupabase();
    let cancelled = false;
    (async () => {
      const { data } = await supabase.auth.getUser();
      if (!data.user) {
        if (!cancelled) setMe(null);
        return;
      }
      const { data: golfer } = await supabase
        .from("golfers")
        .select("id, first_name, last_name, nickname, role")
        .eq("user_id", data.user.id)
        .maybeSingle();
      if (!cancelled) setMe({ email: data.user.email ?? "", golfer });
    })();
    return () => {
      cancelled = true;
    };
  }, []);
  return me;
}
