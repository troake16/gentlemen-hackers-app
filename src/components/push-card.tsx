"use client";

import { useEffect, useState } from "react";
import { Bell, BellOff, Share } from "lucide-react";
import { getSupabase } from "@/lib/supabase/client";
import { currentSubscription, pushSupport, setScoresOnly, subscribe, unsubscribe, type PushSupport } from "@/lib/push";
import { useMe } from "@/lib/use-me";

/** Turn on phone notifications for score updates (and optionally every Clubhouse post). */
export function PushCard({ hideWhenOn = false }: { hideWhenOn?: boolean }) {
  const me = useMe();
  const [support, setSupport] = useState<PushSupport | null>(null);
  const [endpoint, setEndpoint] = useState<string | null>(null);
  const [scoresOnly, setScores] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const s = pushSupport();
    // eslint-disable-next-line react-hooks/set-state-in-effect -- browser capability is only known after mount
    setSupport(s);
    if (s !== "supported") return;
    currentSubscription().then(async (sub) => {
      if (!sub) return;
      setEndpoint(sub.endpoint);
      const { data } = await getSupabase().from("push_subscriptions").select("scores_only").eq("endpoint", sub.endpoint).maybeSingle();
      if (data) setScores(data.scores_only);
    });
  }, []);

  if (!me?.golfer || support === null || support === "unsupported") return null;

  if (support === "needs-install") {
    return (
      <div className="rounded-xl border border-navy/10 bg-white p-4 shadow-sm">
        <p className="flex items-center gap-2 font-semibold text-navy">
          <Bell className="size-4" /> Get score alerts on your iPhone
        </p>
        <p className="mt-1 text-sm text-ink/70">
          Tap <Share className="inline size-4 align-text-bottom" /> Share in Safari, then <strong>Add to Home Screen</strong>. Open the app from your
          home screen and turn on notifications here.
        </p>
      </div>
    );
  }

  async function run(fn: () => Promise<void>) {
    setBusy(true);
    setError(null);
    try {
      await fn();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong.");
    } finally {
      setBusy(false);
    }
  }

  if (hideWhenOn && endpoint) return null;
  const golferId = me.golfer.id;
  return (
    <div className="rounded-xl border border-navy/10 bg-white p-4 shadow-sm">
      <div className="flex items-center justify-between gap-3">
        <p className="flex items-center gap-2 font-semibold text-navy">
          {endpoint ? <Bell className="size-4 text-gold" /> : <BellOff className="size-4 text-ink/40" />}
          Notifications {endpoint ? "on" : "off"}
        </p>
        {endpoint ? (
          <button disabled={busy} onClick={() => run(async () => { await unsubscribe(); setEndpoint(null); })} className="text-sm font-semibold text-crimson">
            Turn off
          </button>
        ) : (
          <button
            disabled={busy}
            onClick={() => run(async () => { const sub = await subscribe(golferId, scoresOnly); setEndpoint(sub.endpoint); })}
            className="rounded-lg bg-navy px-3 py-1.5 text-sm font-semibold text-cream"
          >
            Turn on
          </button>
        )}
      </div>
      <label className="mt-3 flex items-center gap-2 text-sm text-ink/80">
        <input
          type="checkbox"
          checked={scoresOnly}
          onChange={(e) => {
            const v = e.target.checked;
            setScores(v);
            if (endpoint) run(() => setScoresOnly(endpoint, v));
          }}
        />
        Score updates only (skip Clubhouse chatter)
      </label>
      {error && <p className="mt-2 text-sm text-crimson">{error}</p>}
    </div>
  );
}
