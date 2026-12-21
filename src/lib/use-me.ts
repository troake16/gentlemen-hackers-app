"use client";

import { useEffect, useState } from "react";
import { DEMO_ME_ID } from "@/lib/demo-tournament";
import { isPracticing, setPracticing } from "@/lib/practice";
import { getSupabase } from "@/lib/supabase/client";
import { SUPABASE_ENABLED } from "@/lib/supabase/env";
import { setViewAs, SPECTATOR, SPECTATOR_PREVIEW_ID, useViewAs } from "@/lib/view-as";

type MeGolfer = { id: string; first_name: string; last_name: string; nickname: string | null; role: "admin" | "member" | "spectator" };

export interface Me {
  email: string;
  golfer: MeGolfer | null;
  /** Set while the admin is using "View as golfer": `golfer` is then who they're previewing as. */
  preview?: { admin: MeGolfer };
}

const COLUMNS = "id, first_name, last_name, nickname, role";
const PREVIEW_SPECTATOR: MeGolfer = { id: SPECTATOR_PREVIEW_ID, first_name: "Spectator", last_name: "", nickname: null, role: "spectator" };

/** The signed-in user and their golfer profile. `golfer` is null if their email isn't on the roster. */
export function useMe() {
  const [me, setMe] = useState<Me | null | undefined>(undefined);
  const viewAs = useViewAs();
  useEffect(() => {
    if (!SUPABASE_ENABLED) {
      // Local demo mode: act as the demo admin golfer.
      // eslint-disable-next-line react-hooks/set-state-in-effect -- demo identity
      setMe({ email: "demo@example.com", golfer: { id: DEMO_ME_ID, first_name: "Tim", last_name: "Roake", nickname: null, role: "admin" } });
      return;
    }
    const supabase = getSupabase();
    let cancelled = false;
    (async () => {
      const { data } = await supabase.auth.getUser();
      if (!data.user) {
        if (viewAs) setViewAs(null);
        if (!cancelled) setMe(null);
        return;
      }
      const golfer = (await supabase.from("golfers").select(COLUMNS).eq("user_id", data.user.id).maybeSingle()).data as MeGolfer | null;
      const email = data.user.email ?? "";
      // Practice mode is for the admin; the database ignores it for anyone else.
      if (golfer && golfer.role !== "admin" && isPracticing()) setPracticing(false);
      if (viewAs && golfer?.role === "admin") {
        const target =
          viewAs === SPECTATOR ? PREVIEW_SPECTATOR : ((await supabase.from("golfers").select(COLUMNS).eq("id", viewAs).maybeSingle()).data as MeGolfer | null);
        if (target) {
          if (!cancelled) setMe({ email, golfer: target, preview: { admin: golfer } });
          return;
        }
      }
      // Only admins can preview; drop a stale or invalid choice.
      if (viewAs) setViewAs(null);
      if (!cancelled) setMe({ email, golfer });
    })();
    return () => {
      cancelled = true;
    };
  }, [viewAs]);
  return me;
}
