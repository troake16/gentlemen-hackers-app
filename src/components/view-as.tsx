"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Eye, X } from "lucide-react";
import { golferName, type Golfer } from "@/lib/db";
import { getSupabase } from "@/lib/supabase/client";
import { useMe } from "@/lib/use-me";
import { setViewAs, SPECTATOR, SPECTATOR_PREVIEW_ID } from "@/lib/view-as";
import { AsOfBanner } from "@/components/as-of";
import { PracticeBanner } from "@/components/practice";

/** Admin-only: pick a roster golfer (or spectator) to preview the app as. */
export function ViewAsPicker() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [golfers, setGolfers] = useState<Pick<Golfer, "id" | "first_name" | "last_name" | "nickname" | "role" | "active">[] | null>(null);

  useEffect(() => {
    if (!open || golfers) return;
    getSupabase()
      .from("golfers")
      .select("id, first_name, last_name, nickname, role, active")
      .neq("role", "admin")
      .order("first_name")
      .then(({ data }: { data: unknown }) => setGolfers((data as typeof golfers) ?? []));
  }, [open, golfers]);

  function pick(value: string) {
    if (!value) return;
    setViewAs(value);
    router.push("/");
  }

  if (!open) {
    return (
      <button onClick={() => setOpen(true)} className="flex items-center gap-1 rounded-lg border border-navy/30 px-3 py-1.5 text-sm font-semibold text-navy">
        <Eye className="size-4" /> View as golfer
      </button>
    );
  }
  return (
    <div className="w-full rounded-lg bg-parchment/60 p-3">
      <p className="text-sm font-semibold text-navy">Preview the app as…</p>
      <p className="mt-0.5 text-xs text-ink/60">Admin controls are hidden and nothing you do is saved until you exit.</p>
      <select
        defaultValue=""
        onChange={(e) => pick(e.target.value)}
        className="mt-2 w-full rounded-lg border border-navy/20 bg-white px-3 py-2 text-base text-ink"
        aria-label="Golfer to preview as"
      >
        <option value="" disabled>
          {golfers ? "Choose a golfer" : "Loading roster…"}
        </option>
        <option value={SPECTATOR}>A spectator (read-only)</option>
        {golfers
          ?.filter((g) => g.active)
          .map((g) => (
            <option key={g.id} value={g.id}>
              {golferName(g)}
              {g.role === "spectator" ? " (spectator)" : ""}
            </option>
          ))}
      </select>
      <button onClick={() => setOpen(false)} className="mt-2 text-xs font-semibold text-ink/60">
        Cancel
      </button>
    </div>
  );
}

/** Floating reminders shown on every page while practicing or previewing a golfer or a moment, each with a one-tap way back. */
export function ViewAsBanner() {
  const me = useMe();
  const viewing = !!me?.preview && !!me.golfer;
  const who = me?.golfer?.id === SPECTATOR_PREVIEW_ID ? "a spectator" : me?.golfer ? golferName(me.golfer) : "";
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-[calc(max(env(safe-area-inset-bottom),0.5rem)+4.25rem)] z-30 flex flex-col items-center gap-1.5 px-3 *:pointer-events-auto">
      <PracticeBanner />
      <AsOfBanner />
      {viewing && (
        <div className="flex max-w-md items-center gap-2 rounded-full bg-gold py-1.5 pr-1.5 pl-3 text-sm text-navy-deep shadow-lg">
          <Eye className="size-4 shrink-0" />
          <span className="min-w-0 truncate">
            Viewing as <strong>{who}</strong> · preview only
          </span>
          <button onClick={() => setViewAs(null)} className="flex shrink-0 items-center gap-1 rounded-full bg-navy px-2.5 py-1 text-xs font-semibold text-cream">
            <X className="size-3.5" /> Exit
          </button>
        </div>
      )}
    </div>
  );
}
