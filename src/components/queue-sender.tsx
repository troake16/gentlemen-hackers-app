"use client";

import { useEffect, useState } from "react";
import { postLateScoreUpdates } from "@/lib/auto-posts";
import { flushQueue } from "@/lib/score-queue";

/**
 * Sends scores saved without signal, from whatever page is open: right away, every 20 seconds,
 * and whenever the app or the connection comes back. Then posts any big moments they contained.
 */
export function QueueSender() {
  const [problem, setProblem] = useState<string | null>(null);

  useEffect(() => {
    const flush = async () => {
      const r = await flushQueue();
      if (r.rejected) setProblem(`${r.rejected} queued score${r.rejected > 1 ? "s were" : " was"} refused: ${r.rejectedReason}`);
      if (r.sent.length) postLateScoreUpdates(r.sent).catch(() => {});
    };
    flush();
    const timer = setInterval(flush, 20_000);
    const onVisible = () => document.visibilityState === "visible" && flush();
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("online", flush);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("online", flush);
    };
  }, []);

  if (!problem) return null;
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-24 z-40 flex justify-center px-4">
      <button role="alert" onClick={() => setProblem(null)} className="pointer-events-auto max-w-sm rounded-2xl bg-crimson px-4 py-3 text-base font-semibold text-cream shadow-lg">
        {problem}
        <span className="block text-sm font-normal text-cream/85">Tap to close</span>
      </button>
    </div>
  );
}
