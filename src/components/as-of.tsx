"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { CalendarClock, X } from "lucide-react";
import { getSupabase } from "@/lib/supabase/client";
import { setAsOf, useAsOf } from "@/lib/today";

const TIMES = [
  { label: "Morning", at: "07:30" },
  { label: "Midday", at: "13:00" },
  { label: "Evening", at: "19:00" },
];

const addDays = (day: string, n: number) => {
  const d = new Date(`${day}T12:00`);
  d.setDate(d.getDate() + n);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};
const dayLabel = (day: string) => new Date(`${day}T12:00`).toLocaleDateString([], { weekday: "short", month: "short", day: "numeric" });

/** The trip's round days, plus the day before (arrival) and the day after (going home). */
export function previewDays(playDates: (string | null)[]): string[] {
  const dates = [...new Set(playDates.filter((d): d is string => !!d))].sort();
  if (!dates.length) return [];
  return [addDays(dates[0], -1), ...dates, addDays(dates.at(-1)!, 1)];
}

/** Admin-only: preview the app at a moment of the trip, so Home can be checked day by day. */
export function AsOfPicker() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [days, setDays] = useState<string[] | null>(null);
  const [custom, setCustom] = useState("");

  useEffect(() => {
    if (!open || days) return;
    const supabase = getSupabase();
    supabase
      .from("trips")
      .select("id")
      .eq("is_active", true)
      .maybeSingle()
      .then(async ({ data: trip }: { data: { id: string } | null }) => {
        if (!trip) return setDays([]);
        const { data } = await supabase.from("rounds").select("play_date").eq("trip_id", trip.id);
        setDays(previewDays(((data as { play_date: string | null }[]) ?? []).map((r) => r.play_date)));
      });
  }, [open, days]);

  function pick(ms: number) {
    if (Number.isNaN(ms)) return;
    setAsOf(ms);
    router.push("/");
  }

  if (!open) {
    return (
      <button onClick={() => setOpen(true)} className="flex items-center gap-1 rounded-lg border border-navy/30 px-3 py-1.5 text-sm font-semibold text-navy">
        <CalendarClock className="size-4" /> Preview a day
      </button>
    );
  }
  return (
    <div className="w-full rounded-lg bg-parchment/60 p-3">
      <p className="text-sm font-semibold text-navy">See the app at a moment of the trip</p>
      <p className="mt-0.5 text-xs text-ink/60">Home, Score and the leaderboard act as if it were that time. Scores and data stay as they are today.</p>
      {days === null && <p className="mt-2 text-sm text-ink/50">Loading trip days…</p>}
      {days?.length === 0 && <p className="mt-2 text-sm text-ink/50">Set the round dates in Rounds &amp; Tee Times first, or pick a time below.</p>}
      <div className="mt-2 space-y-1.5">
        {days?.map((day) => (
          <div key={day} className="grid grid-cols-[6.5rem_repeat(3,1fr)] items-center gap-1.5">
            <span className="text-sm font-semibold text-navy">{dayLabel(day)}</span>
            {TIMES.map(({ label, at }) => (
              <button
                key={label}
                onClick={() => pick(new Date(`${day}T${at}`).getTime())}
                className="rounded-md border border-navy/20 bg-white py-1.5 text-xs font-semibold text-navy"
              >
                {label}
              </button>
            ))}
          </div>
        ))}
      </div>
      <div className="mt-3 flex gap-2">
        <input
          type="datetime-local"
          value={custom}
          onChange={(e) => setCustom(e.target.value)}
          className="min-w-0 flex-1 rounded-lg border border-navy/20 bg-white px-3 py-2 text-base text-ink"
          aria-label="Exact date and time to preview"
        />
        <button
          disabled={!custom}
          onClick={() => pick(new Date(custom).getTime())}
          className="rounded-lg bg-navy px-3 py-2 text-sm font-semibold text-cream disabled:opacity-40"
        >
          Go
        </button>
      </div>
      <button onClick={() => setOpen(false)} className="mt-2 text-xs font-semibold text-ink/60">
        Cancel
      </button>
    </div>
  );
}

/** Banner line shown while previewing another moment, with a one-tap way back to now. */
export function AsOfBanner() {
  const asOf = useAsOf();
  if (asOf === null) return null;
  const when = new Date(asOf).toLocaleString([], { weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
  return (
    <div className="flex max-w-md items-center gap-2 rounded-full bg-gold py-1.5 pr-1.5 pl-3 text-sm text-navy-deep shadow-lg">
      <CalendarClock className="size-4 shrink-0" />
      <span className="min-w-0 truncate">
        As of <strong>{when}</strong>
      </span>
      <button onClick={() => setAsOf(null)} className="flex shrink-0 items-center gap-1 rounded-full bg-navy px-2.5 py-1 text-xs font-semibold text-cream">
        <X className="size-3.5" /> Back to now
      </button>
    </div>
  );
}
