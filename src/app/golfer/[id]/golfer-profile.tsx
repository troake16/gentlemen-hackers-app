"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { ChevronLeft, Loader2, Medal, Star, Trophy } from "lucide-react";
import { Avatar } from "@/components/avatar";
import { TeamLogo } from "@/components/team-logo";
import { courseShortName, golferCourses } from "@/lib/course-stats";
import { golferName } from "@/lib/db";
import { FOUNDING_YEAR, originalSix } from "@/lib/founding";
import { golferHistory, recText, useClubData, type Rec } from "@/lib/history";
import { useMe } from "@/lib/use-me";

export function GolferProfile() {
  const { id } = useParams<{ id: string }>();
  const d = useClubData();
  const me = useMe();

  if (!d) {
    return (
      <p className="flex justify-center py-16 text-ink/50">
        <Loader2 className="size-6 animate-spin" />
      </p>
    );
  }
  const g = d.golfers.find((x) => x.id === id);
  if (!g) return <p className="px-5 py-16 text-center text-ink/60">Golfer not found.</p>;

  const h = golferHistory(d, g.id);
  const current = h.years.find((y) => d.trips.find((t) => t.year === y.year)?.is_active)?.team;
  const titles = h.trophies.filter((t) => t.kind === "champion");
  const mvps = h.trophies.filter((t) => t.kind === "mvp" || t.kind === "co_mvp");
  const others = h.trophies.filter((t) => t.kind !== "champion" && t.kind !== "captain");
  const captainYears = new Set(h.trophies.filter((t) => t.kind === "captain").map((t) => t.year));
  const none: Rec = { w: 0, l: 0, h: 0 };
  const rivals = [...new Set([...h.h2h.keys(), ...h.h2hPairs.keys()])]
    .map((opp) => {
      const sun = h.h2h.get(opp) ?? none;
      const sat = h.h2hPairs.get(opp) ?? none;
      return { opp: d.golfers.find((x) => x.id === opp), sun, sat, r: { w: sun.w + sat.w, l: sun.l + sat.l, h: sun.h + sat.h } };
    })
    .filter((x) => x.opp)
    .sort((a, b) => b.r.w + b.r.l + b.r.h - (a.r.w + a.r.l + a.r.h));
  const courses = golferCourses(d, g.id);
  const founder = originalSix(d).has(g.id);

  return (
    <div>
      <header className="pt-safe bg-navy text-cream">
        <div className="px-4 pt-4">
          <Link href="/club" className="flex items-center gap-1 text-sm text-cream/70">
            <ChevronLeft className="size-4" /> The Club
          </Link>
        </div>
        <div className="flex items-center gap-4 px-5 pt-3 pb-5">
          <Avatar golfer={g} size={96} ring={current?.color ?? "#faf7f0"} />
          <div className="min-w-0">
            {current && <p className="text-xs font-semibold tracking-wider uppercase" style={{ color: "#f3c8cb" }}>{current.name}</p>}
            <h1 className="font-display text-4xl leading-none">{golferName(g)}</h1>
            {g.nickname && <p className="text-sm text-cream/70">&ldquo;{g.nickname}&rdquo;</p>}
            {g.first_year && <p className="text-sm text-cream/70">Hacker since {g.first_year}</p>}
            {founder && (
              <Link
                href={`/club/${FOUNDING_YEAR}`}
                className="mt-1 inline-flex items-center gap-1 rounded-full border border-cream/25 px-2 py-0.5 text-[11px] font-medium text-cream/70"
              >
                <Star className="size-3 text-gold/80" /> Original 6
              </Link>
            )}
          </div>
        </div>
        <div className="h-1 bg-crimson" />
      </header>

      <div className="space-y-5 px-4 py-5">
        {titles.length > 0 && (
          <div className="flex flex-wrap justify-center gap-2">
            {titles.map((t) => (
              <span
                key={t.year}
                className="flex items-center gap-1 rounded-full bg-gold/25 px-3 py-1 text-sm font-semibold text-navy"
                title={captainYears.has(t.year) ? "Champion and winning captain" : "Champion"}
              >
                <Trophy className="size-4 text-gold" />
                {t.year}
                {captainYears.has(t.year) && <Medal className="size-4 text-crimson" aria-label="Winning captain" />}
              </span>
            ))}
          </div>
        )}
        {others.length > 0 && (
          <div className="flex flex-wrap justify-center gap-2">
            {others.map((t, i) => (
              <span key={i} className="flex items-center gap-1 rounded-full bg-navy px-3 py-1 text-sm font-semibold text-cream">
                <Star className="size-4 text-gold" />
                {t.year}
                {t.kind === "mvp" ? " MVP" : t.kind === "co_mvp" ? " Co-MVP" : t.kind === "hole_in_one" ? ` Hole-in-one ⛳${t.note ? ` ${t.note}` : ""}` : t.note ? ` ${t.note}` : ""}
              </span>
            ))}
          </div>
        )}
        {captainYears.size > 0 && (
          <p className="-mt-3 flex items-center justify-center gap-1 text-xs text-ink/50">
            <Medal className="size-3.5 text-crimson" /> Winning captain
          </p>
        )}

        <div className="grid grid-cols-3 gap-2 text-center">
          <Stat label="Titles" value={String(titles.length)} />
          <Stat label="MVPs" value={String(mvps.length)} />
          <Stat label="Match record" value={recText(h.career)} />
        </div>

        {g.tagline && <blockquote className="rounded-xl bg-parchment p-4 text-lg italic">&ldquo;{g.tagline}&rdquo;</blockquote>}
        {g.bio && <p className="leading-relaxed text-ink/80">{g.bio}</p>}

        {me?.golfer?.id === g.id && (
          <Link href="/me" className="block rounded-lg bg-navy py-2 text-center text-sm font-semibold text-cream">
            Edit my photo and tagline
          </Link>
        )}

        {h.years.length > 0 && (
          <section>
            <h2 className="font-display text-2xl text-navy">Trip History</h2>
            <ul className="mt-2 divide-y divide-navy/5 rounded-xl border border-navy/10 bg-white shadow-sm">
              {h.years.map((y) => (
                <li key={y.year} className="flex items-center gap-3 px-4 py-2">
                  <span className="font-display text-xl text-navy">{y.year}</span>
                  <TeamLogo team={y.team} size={28} width={44} />
                  <span className="flex-1">{y.team?.name}</span>
                  {h.trophies.some((t) => t.year === y.year && t.kind === "champion") && <Trophy className="size-4 text-gold" />}
                </li>
              ))}
            </ul>
          </section>
        )}

        {courses.length > 0 && (
          <section>
            <h2 className="font-display text-2xl text-navy">By Course</h2>
            <p className="text-xs text-ink/50">Saturday and Sunday matches at each course since {Math.min(...courses.flatMap((c) => c.years))}</p>
            <ul className="mt-2 divide-y divide-navy/5 rounded-xl border border-navy/10 bg-white shadow-sm">
              {courses.map((c) => (
                <li key={c.course} className="flex items-center gap-3 px-4 py-2">
                  <span className="min-w-0 flex-1">
                    <span className="block">{courseShortName(c.course)}</span>
                    <span className="block text-[11px] text-ink/50">{c.years.join(", ")}</span>
                  </span>
                  <span className={`font-semibold ${recColor(c.rec)}`}>{recText(c.rec)}</span>
                </li>
              ))}
            </ul>
          </section>
        )}

        <section>
          <h2 className="font-display text-2xl text-navy">Head-to-Head</h2>
          <p className="text-xs text-ink/50">All-time 6-hole matches against each golfer: Sunday singles plus Saturday 2v2</p>
          {rivals.length === 0 ? (
            <p className="mt-2 text-sm text-ink/50">No matches on record yet.</p>
          ) : (
            <ul className="mt-2 divide-y divide-navy/5 rounded-xl border border-navy/10 bg-white shadow-sm">
              {rivals.map(({ opp, r, sun, sat }) => (
                <li key={opp!.id}>
                  <Link href={`/golfer/${opp!.id}`} className="flex items-center gap-3 px-4 py-2">
                    <Avatar golfer={opp!} size={32} />
                    <span className="min-w-0 flex-1">
                      <span className="block">{golferName(opp!)}</span>
                      <span className="block text-[11px] text-ink/50">
                        Singles {recText(sun)} · 2v2 {recText(sat)}
                      </span>
                    </span>
                    <span className={`font-semibold ${recColor(r)}`}>
                      {recText(r)}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}

/** Green for a winning record, red for a losing one. */
const recColor = (r: Rec) => (r.w > r.l ? "text-green-700" : r.w < r.l ? "text-crimson" : "text-ink/60");

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl border border-navy/10 bg-white py-3 shadow-sm">
      <p className="font-display text-3xl leading-none text-navy">{value}</p>
      <p className="text-[10px] tracking-wider text-ink/50 uppercase">{label}</p>
    </div>
  );
}
