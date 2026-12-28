"use client";

import Image from "next/image";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ChevronLeft, Loader2, Star, Trophy } from "lucide-react";
import { Avatar } from "@/components/avatar";
import { formatDate, toPar } from "@/lib/format";
import { tripLogo } from "@/lib/trip-logo";
import { TeamLogo } from "@/components/team-logo";
import { TripPhotos } from "@/components/trip-photos";
import { isFoundingTrip } from "@/lib/founding";
import { golferName, type Golfer, type Team } from "@/lib/db";
import { useClubData, type HistoricResult } from "@/lib/history";
import { SUPABASE_ENABLED } from "@/lib/supabase/env";
import { useMe } from "@/lib/use-me";

/** Results page for a past trip, built from imported history (historic_results). */
export function TripResults() {
  const { year } = useParams<{ year: string }>();
  const d = useClubData();
  const me = useMe();

  if (!d) {
    return (
      <p className="flex justify-center py-16 text-ink/50">
        <Loader2 className="size-6 animate-spin" />
      </p>
    );
  }
  const trip = d.trips.find((t) => t.year === Number(year));
  if (!trip) return <p className="px-5 py-16 text-center text-ink/60">Trip not found.</p>;

  const golfer = (id: string | null) => d.golfers.find((g) => g.id === id);
  const name = (id: string | null) => {
    const g = golfer(id);
    return g ? golferName(g) : "?";
  };
  const teams = d.teams
    .filter((t) => t.trip_id === trip.id)
    .sort((a, b) => (a.final_position ?? 99) - (b.final_position ?? 99) || a.name.localeCompare(b.name));
  const teamByName = new Map(teams.map((t) => [t.name, t]));
  const hist = d.historic.filter((h) => h.trip_id === trip.id);
  const records = new Map(hist.filter((h) => h.kind === "team_record").map((h) => [h.team_name, h]));
  const courses = hist.filter((h) => h.kind === "course").sort((a, b) => Number(a.value) - Number(b.value));
  const friday = hist.filter((h) => h.kind === "friday_scramble").sort((a, b) => Number(b.value) - Number(a.value));
  const pairs = groupMatches(hist.filter((h) => h.kind === "pairs_match"), true);
  const singles = groupMatches(hist.filter((h) => h.kind === "match"), false);
  const players = hist.filter((h) => h.kind === "player_weekend").sort((a, b) => Number(b.value) - Number(a.value));
  const mvps = [trip.mvp_golfer_id, ...d.awards.filter((a) => a.year === trip.year && (a.kind === "mvp" || a.kind === "co_mvp")).map((a) => a.golfer_id)]
    .filter((id, i, all): id is string => !!id && all.indexOf(id) === i);
  const founding = isFoundingTrip(trip);
  const myId = me?.golfer?.id;
  const isAdmin = me?.golfer?.role === "admin";
  const onRoster = !!myId && d.members.some((m) => m.trip_id === trip.id && m.golfer_id === myId);
  const dates = trip.start_date && trip.end_date ? `${fmtDate(trip.start_date)} – ${fmtDate(trip.end_date)}` : null;

  return (
    <div>
      <header className="pt-safe bg-navy text-cream">
        <div className="px-4 pt-4">
          <Link href="/club/archive" className="flex items-center gap-1 text-sm text-cream/70">
            <ChevronLeft className="size-4" /> Trip Archive
          </Link>
        </div>
        <div className="flex items-center gap-4 px-5 pt-3 pb-5">
          <Image src={tripLogo(trip.year)} alt={`${trip.year} trip logo`} width={96} height={96} className="size-24 rounded-xl bg-cream object-contain p-1" />
          <div className="min-w-0">
            <h1 className="font-display text-5xl leading-none">{trip.year}</h1>
            <p className="text-sm text-cream/80">{trip.name}</p>
            {dates && <p className="text-xs text-cream/60">{dates}</p>}
          </div>
        </div>
        <div className="h-1 bg-crimson" />
      </header>

      <div className="space-y-5 px-4 py-5">
        {founding && <OriginalSix teams={teams} golfer={golfer} memberIds={(teamId) => d.members.filter((m) => m.team_id === teamId).map((m) => m.golfer_id)} />}

        {trip.champion_team_name && (
          <div className="rounded-xl bg-gold/20 p-4 text-center">
            {teamByName.get(trip.champion_team_name)?.logo_path ? (
              <TeamLogo team={teamByName.get(trip.champion_team_name)} size={112} width={240} className="mx-auto mb-1" />
            ) : (
              <Trophy className="mx-auto size-7 text-gold" />
            )}
            <p className="font-display text-3xl text-navy">{trip.champion_team_name}</p>
            <p className="text-xs tracking-wider text-ink/60 uppercase">Champions</p>
            {mvps.length > 0 && (
              <p className="mt-2 flex items-center justify-center gap-1 text-sm font-semibold text-navy">
                <Star className="size-4 text-gold" /> {mvps.length > 1 ? "Co-MVPs" : "MVP"}: {mvps.map(name).join(" & ")}
              </p>
            )}
          </div>
        )}

        {!founding && (
        <section>
          <h2 className="font-display text-2xl text-navy">Final Standings</h2>
          <ul className="mt-2 divide-y divide-navy/5 rounded-xl border border-navy/10 bg-white shadow-sm">
            {teams.map((t) => {
              const r = records.get(t.name);
              return (
                <li key={t.id} className="flex items-center gap-3 px-4 py-2">
                  <span className="w-5 text-center font-display text-xl text-navy">{t.final_position ?? ""}</span>
                  <TeamLogo team={t} size={36} width={56} />
                  <span className="flex-1 font-semibold">{t.name}</span>
                  {r?.label && <span className="text-xs text-ink/50">{r.label}</span>}
                  {t.final_points != null && <span className="w-10 text-right font-display text-xl text-navy">{Number(t.final_points)}</span>}
                </li>
              );
            })}
          </ul>
          {records.size > 0 && <p className="mt-1 text-xs text-ink/50">Points on today&apos;s scoring. Record is 6-hole matches won-lost-halved.</p>}
        </section>
        )}

        {friday.length > 0 && (
          <section>
            <h2 className="font-display text-2xl text-navy">Friday Scramble</h2>
            {friday[0].details.course && <p className="text-xs text-ink/50">{String(friday[0].details.course)}</p>}
            <ul className="mt-2 divide-y divide-navy/5 rounded-xl border border-navy/10 bg-white shadow-sm">
              {friday.map((f) => (
                <li key={f.id} className="flex items-center gap-3 px-4 py-2">
                  <span className="w-8 text-sm font-semibold text-ink/60">{f.label}</span>
                  <TeamDot team={teamByName.get(f.team_name ?? "")} />
                  <span className="flex-1">{f.team_name}</span>
                  <span className="text-sm text-ink/60">{toPar(Number(f.details.to_par))}</span>
                  <span className="w-10 text-right font-semibold text-navy">{Number(f.value)} pts</span>
                </li>
              ))}
            </ul>
          </section>
        )}

        {pairs.length > 0 && (
          <MatchSection title="Saturday 2v2" groups={pairs} name={name} teamByName={teamByName} />
        )}
        {singles.length > 0 && (
          <MatchSection title="Sunday Singles" groups={singles} name={name} teamByName={teamByName} />
        )}

        {players.length > 0 && (
          <section>
            <h2 className="font-display text-2xl text-navy">Player Points</h2>
            <ul className="mt-2 divide-y divide-navy/5 rounded-xl border border-navy/10 bg-white shadow-sm">
              {players.map((p) => (
                <li key={p.id}>
                  <Link href={`/golfer/${p.golfer_id}`} className="flex items-center gap-3 px-4 py-2">
                    <TeamDot team={teamByName.get(p.team_name ?? "")} />
                    <span className="flex-1">{name(p.golfer_id)}</span>
                    <span className="text-xs text-ink/50">{p.label}</span>
                    <span className="w-10 text-right font-semibold text-navy">{Number(p.value)}</span>
                  </Link>
                </li>
              ))}
            </ul>
            <p className="mt-1 text-xs text-ink/50">Match points plus the team&apos;s Friday scramble points.</p>
          </section>
        )}

        {!founding && (
        <section>
          <h2 className="font-display text-2xl text-navy">Rosters</h2>
          <div className="mt-2 space-y-2">
            {teams.map((t) => {
              const roster = d.members
                .filter((m) => m.team_id === t.id)
                .map((m) => golfer(m.golfer_id))
                .filter((g): g is Golfer => !!g);
              return (
                <div key={t.id} className="flex gap-3 rounded-xl border border-navy/10 bg-white p-3 shadow-sm" style={{ borderLeft: `5px solid ${t.color}` }}>
                  {t.logo_path && <TeamLogo team={t} size={64} width={96} />}
                  <div className="min-w-0 flex-1">
                  <p className="font-semibold text-navy">{t.name}</p>
                  {roster.length === 0 ? (
                    <p className="text-sm text-ink/50">Roster not added yet.</p>
                  ) : (
                    <p className="text-sm text-ink/80">
                      {roster.map((g, i) => (
                        <span key={g.id}>
                          {i > 0 && ", "}
                          <Link href={`/golfer/${g.id}`} className={t.captain_id === g.id ? "font-semibold" : ""}>
                            {golferName(g)}
                          </Link>
                        </span>
                      ))}
                    </p>
                  )}
                  </div>
                </div>
              );
            })}
          </div>
        </section>
        )}

        {SUPABASE_ENABLED && me !== undefined && (
          <TripPhotos
            tripId={trip.id}
            golfers={d.golfers}
            myId={myId}
            isAdmin={isAdmin}
            canUpload={onRoster || isAdmin}
            rosterIds={d.members.filter((m) => m.trip_id === trip.id).map((m) => m.golfer_id)}
          />
        )}

        {trip.notes && (
          <section className="rounded-xl bg-parchment p-4">
            <h2 className="text-xs font-semibold tracking-wider text-ink/60 uppercase">About this trip</h2>
            <p className="mt-1 text-sm leading-relaxed whitespace-pre-line text-ink/80">{trip.notes}</p>
          </section>
        )}

        {courses.length > 0 && (
          <section>
            <h2 className="font-display text-2xl text-navy">Where We Played</h2>
            <ul className="mt-2 divide-y divide-navy/5 rounded-xl border border-navy/10 bg-white shadow-sm">
              {courses.map((c) => (
                <li key={c.id} className="flex items-center gap-3 px-4 py-2">
                  <div className="w-20 shrink-0">
                    <p className="text-sm font-semibold text-navy">{c.label}</p>
                    <p className="text-xs text-ink/50">{formatDate(String(c.details.date), { month: "short", day: "numeric" })}</p>
                  </div>
                  <span className="flex-1">{String(c.details.course)}</span>
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>
    </div>
  );
}

/** The 2015 founding trip: no competition, just the six who started it. */
function OriginalSix({ teams, golfer, memberIds }: { teams: Team[]; golfer: (id: string) => Golfer | undefined; memberIds: (teamId: string) => string[] }) {
  const six = teams.flatMap((t) => memberIds(t.id)).map(golfer).filter((g): g is Golfer => !!g);
  return (
    <section className="rounded-xl bg-gold/20 p-4 text-center">
      <Star className="mx-auto size-7 text-gold" />
      <p className="font-display text-3xl text-navy">The Original 6</p>
      <p className="text-xs tracking-wider text-ink/60 uppercase">Where it all started</p>
      <div className="mt-3 grid grid-cols-3 gap-3">
        {six.map((g) => (
          <Link key={g.id} href={`/golfer/${g.id}`} className="flex flex-col items-center gap-1">
            <Avatar golfer={g} size={56} />
            <span className="text-xs leading-tight font-semibold text-navy">
              {g.first_name}
              <br />
              {g.last_name}
            </span>
          </Link>
        ))}
      </div>
    </section>
  );
}

interface MatchGroup {
  key: string;
  first: HistoricResult;
  segments: HistoricResult[];
}

/** One card per matchup (same players), with its three 6-hole segments. */
function groupMatches(rows: HistoricResult[], pairs: boolean): MatchGroup[] {
  const map = new Map<string, MatchGroup>();
  for (const r of rows) {
    const key = pairs
      ? [r.golfer_id, r.details.partner_id, r.opponent_id, r.details.opponent_partner_id].join("|")
      : [r.golfer_id, r.opponent_id].sort().join("|");
    const g = map.get(key) ?? { key, first: r, segments: [] };
    g.segments.push(r);
    map.set(key, g);
  }
  const groups = [...map.values()];
  for (const g of groups) g.segments.sort((a, b) => Number(a.details.segment) - Number(b.details.segment));
  return groups.sort((a, b) => String(a.first.details.group ?? "").localeCompare(String(b.first.details.group ?? "")));
}

function MatchSection({
  title,
  groups,
  name,
  teamByName,
}: {
  title: string;
  groups: MatchGroup[];
  name: (id: string | null) => string;
  teamByName: Map<string, Team>;
}) {
  return (
    <section>
      <h2 className="font-display text-2xl text-navy">{title}</h2>
      <div className="mt-2 space-y-2">
        {groups.map(({ key, first, segments }) => {
          const side = (lead: string | null, partner: unknown) => [lead, partner as string | undefined].filter(Boolean).map((id) => name(id as string)).join(" & ");
          const a = side(first.golfer_id, first.details.partner_id);
          const b = side(first.opponent_id, first.details.opponent_partner_id);
          const teamA = teamByName.get(first.team_name ?? "");
          const teamB = teamByName.get(String(first.details.opponent_team ?? ""));
          const pts = segments.reduce((s, r) => s + (r.outcome === "W" ? 1 : r.outcome === "H" ? 0.5 : 0), 0);
          return (
            <div key={key} className="rounded-xl border border-navy/10 bg-white p-3 shadow-sm">
              <div className="flex items-center gap-2 text-sm">
                <TeamDot team={teamA} />
                <span className="flex-1 font-semibold">{a}</span>
                <span className="font-display text-lg text-navy">{pts}</span>
              </div>
              <div className="flex items-center gap-2 text-sm">
                <TeamDot team={teamB} />
                <span className="flex-1 font-semibold">{b}</span>
                <span className="font-display text-lg text-navy">{segments.length - pts}</span>
              </div>
              <div className="mt-2 flex gap-1.5">
                {segments.map((s) => {
                  const winner = s.outcome === "W" ? teamA : s.outcome === "L" ? teamB : undefined;
                  const hw = s.details.holes_won;
                  const hl = s.details.holes_lost;
                  const sa = s.details.strokes;
                  const sb = s.details.opponent_strokes;
                  const score =
                    sa != null && sb != null
                      ? ` ${toPar(Number(sa))} v ${toPar(Number(sb))}`
                      : hw == null
                        ? ""
                        : s.outcome === "L"
                          ? ` ${hl}-${hw}`
                          : ` ${hw}-${hl}`;
                  return (
                    <span
                      key={s.id}
                      className={`flex-1 rounded px-1.5 py-1 text-center text-[11px] font-semibold ${winner ? "text-white" : "bg-ink/15 text-ink"}`}
                      style={winner ? { background: winner.color } : undefined}
                      title={winner ? `${winner.name} won` : "Halved"}
                    >
                      {segmentLabel(s)}
                      {winner ? score : sa != null ? score : " halved"}
                    </span>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
      <p className="mt-1 text-xs text-ink/50">Each 6-hole match is worth 1 point and is shaded in the winning team&apos;s color.</p>
    </section>
  );
}

function segmentLabel(r: HistoricResult) {
  const seg = Number(r.details.segment);
  const fmt = { four_ball: "4-Ball", two_man_scramble: "Scramble", modified_alt_shot: "Alt Shot" }[String(r.details.format)];
  if (r.details.format === "stroke_18") return "18 holes";
  return fmt ?? `Holes ${seg * 6 - 5}-${seg * 6}`;
}

function TeamDot({ team }: { team: Team | undefined }) {
  return <span className="size-2.5 shrink-0 rounded-full" style={{ background: team?.color ?? "#ccc" }} />;
}

const fmtDate = (s: string) => formatDate(s, { month: "short", day: "numeric", year: "numeric" });
