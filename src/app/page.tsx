import Image from "next/image";
import Link from "next/link";
import { ChevronRight, Flag, MapPin } from "lucide-react";
import { Countdown } from "@/components/countdown";
import { ACTIVE_TRIP } from "@/lib/trip";

export default function Home() {
  return (
    <div>
      <section className="pt-safe relative overflow-hidden bg-navy text-cream">
        <div className="flex flex-col items-center px-5 pt-8 pb-6 text-center">
          <Image src="/brand/crest.png" alt="Gentlemen Hackers Golf Club crest" width={148} height={148} priority className="drop-shadow-lg" />
          <p className="mt-4 text-xs tracking-[0.3em] text-cream/60 uppercase">Est. 2015</p>
          <h1 className="font-display text-5xl leading-none tracking-wide">Gentlemen Hackers</h1>
          <p className="mt-2 flex items-center gap-1 text-sm text-cream/80">
            <MapPin className="size-4" /> {ACTIVE_TRIP.year} · {ACTIVE_TRIP.name}
          </p>
        </div>
        <div className="px-5 pb-6">
          <p className="mb-2 text-center text-[11px] tracking-[0.25em] text-cream/60 uppercase">Until first tee</p>
          <Countdown target={ACTIVE_TRIP.firstTeeAt} />
        </div>
        <div className="h-1 bg-crimson" />
      </section>

      <section className="space-y-3 px-5 py-6">
        <h2 className="font-display text-2xl tracking-wide text-navy">The Weekend</h2>
        {ACTIVE_TRIP.rounds.map((r) => (
          <div key={r.day} className="flex items-center gap-3 rounded-xl border border-navy/10 bg-white p-4 shadow-sm">
            <div className="flex size-11 items-center justify-center rounded-full bg-crimson text-cream">
              <Flag className="size-5" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-xs font-semibold tracking-wider text-crimson uppercase">{r.day}</p>
              <p className="font-semibold text-navy">{r.format}</p>
              <p className="truncate text-sm text-ink/60">
                {r.course} · {r.tees} tees
              </p>
            </div>
          </div>
        ))}
        <Link
          href="/leaderboard"
          className="mt-2 flex items-center justify-between rounded-xl bg-navy px-4 py-3 font-semibold text-cream"
        >
          Live leaderboard <ChevronRight className="size-5" />
        </Link>
        <Link
          href="/score"
          className="flex items-center justify-between rounded-xl bg-crimson px-4 py-3 font-semibold text-cream"
        >
          Enter scores <ChevronRight className="size-5" />
        </Link>
      </section>
    </div>
  );
}
