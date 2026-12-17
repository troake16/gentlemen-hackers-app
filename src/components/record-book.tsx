"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { Trophy } from "lucide-react";
import { golferName } from "@/lib/db";
import { recText, useClubData, type ClubData } from "@/lib/history";
import {
  aces,
  bestPartnerships,
  bestScrambles,
  bestWinPct,
  careerWins,
  mostTitles,
  PARTNERSHIP_MIN_MATCHES,
  perfectWeekends,
  WIN_PCT_MIN_MATCHES,
  winPct,
} from "@/lib/record-book";

const pct = (x: number) => `${(x * 100).toFixed(1)}%`;
const toPar = (n: number) => (n === 0 ? "E" : n > 0 ? `+${n}` : `${n}`);

function Who({ d, id }: { d: ClubData; id: string }) {
  const g = d.golfers.find((x) => x.id === id);
  if (!g) return <span>?</span>;
  return (
    <Link href={`/golfer/${id}`} className="font-semibold text-navy underline-offset-2 hover:underline">
      {golferName(g)}
    </Link>
  );
}

function Card({ title, note, children }: { title: string; note?: string; children: ReactNode }) {
  return (
    <div className="rounded-xl border border-navy/10 bg-white p-3 shadow-sm">
      <h3 className="font-display text-lg tracking-wide text-navy">{title}</h3>
      {note && <p className="text-[11px] text-ink/50">{note}</p>}
      <ol className="mt-2 space-y-1.5 text-sm">{children}</ol>
    </div>
  );
}

function Row({ rank, children, stat }: { rank?: number; children: ReactNode; stat: ReactNode }) {
  return (
    <li className="flex items-baseline gap-2">
      {rank !== undefined && <span className="w-4 shrink-0 text-xs font-bold text-crimson">{rank}</span>}
      <span className="min-w-0 flex-1">{children}</span>
      <span className="shrink-0 text-right text-xs font-semibold text-ink/70 tabular-nums">{stat}</span>
    </li>
  );
}

/** Rank numbers that repeat for ties ("1, 2, 2, 4"). */
function ranks<T>(rows: T[], key: (r: T) => number | string) {
  const out: number[] = [];
  rows.forEach((r, i) => out.push(i > 0 && key(rows[i - 1]) === key(r) ? out[i - 1] : i + 1));
  return out;
}

const Empty = () => <li className="text-xs text-ink/50">Nobody yet.</li>;

/** All-time club records, built from imported history plus finalized rounds in the app. */
export function RecordBook() {
  const d = useClubData();
  if (!d) return null;

  const { perfect, nearMisses } = perfectWeekends(d);
  const scrambles = bestScrambles(d);
  const wins = careerWins(d);
  const pcts = bestWinPct(d);
  const pairs = bestPartnerships(d);
  const holeInOnes = aces(d);
  const titles = mostTitles(d);
  const titleRanks = ranks(titles, (t) => t.years.length);

  const scrRanks = ranks(scrambles, (s) => s.toPar);
  const winRanks = ranks(wins, (w) => w.rec.w);
  const pctRanks = ranks(pcts, (p) => winPct(p.rec));
  const pairRanks = ranks(pairs, (p) => winPct(p.rec));

  return (
    <section className="px-4 py-5">
      <div className="space-y-3">
        <Card title="Most Titles" note="Trips won, as a member of the champion team">
          {titles.length === 0 && <Empty />}
          {titles.map((e, i) => (
            <Row
              key={e.golferId}
              rank={titleRanks[i]}
              stat={
                <span className="flex items-center gap-1">
                  <Trophy className="size-3.5 text-gold" /> {e.years.length}
                </span>
              }
            >
              <Who d={d} id={e.golferId} />
              <span className="block text-[11px] text-ink/50">{e.years.join(", ")}</span>
            </Row>
          ))}
        </Card>

        <Card title="Perfect Weekend Club" note="10 points: a 6-0 sweep plus the Friday scramble win">
          {perfect.length === 0 && <Empty />}
          {perfect.map((e) => (
            <Row key={`${e.golferId}-${e.year}`} stat={`${e.points} pts · ${recText(e.rec)}`}>
              <Who d={d} id={e.golferId} /> <span className="text-ink/50">{e.year}</span>
            </Row>
          ))}
          {nearMisses.length > 0 && (
            <>
              <li className="pt-1 text-[11px] font-semibold tracking-wider text-ink/50 uppercase">Near misses (swept every match)</li>
              {nearMisses.map((e) => (
                <Row key={`${e.golferId}-${e.year}`} stat={`${e.points} pts · ${recText(e.rec)}`}>
                  <Who d={d} id={e.golferId} /> <span className="text-ink/50">{e.year}</span>
                </Row>
              ))}
            </>
          )}
        </Card>

        <Card title="Best Scramble Round" note="Friday 4-man scramble, by score to par">
          {scrambles.length === 0 && <Empty />}
          {scrambles.map((s, i) => (
            <Row key={`${s.year}-${s.teamName}`} rank={scrRanks[i]} stat={toPar(s.toPar)}>
              <span className="font-semibold text-navy">{s.teamName}</span> <span className="text-ink/50">{s.year}</span>
              {s.course && <span className="block text-[11px] text-ink/50">{s.course}</span>}
              {s.roster.length > 0 && (
                <span className="block text-[11px] text-ink/60">
                  {s.roster
                    .map((id) => d.golfers.find((g) => g.id === id))
                    .filter(Boolean)
                    .map((g) => g!.last_name)
                    .join(", ")}
                </span>
              )}
            </Row>
          ))}
        </Card>

        <Card title="Career Wins" note="6-hole Saturday and Sunday matches won">
          {wins.length === 0 && <Empty />}
          {wins.map((e, i) => (
            <Row key={e.golferId} rank={winRanks[i]} stat={`${e.rec.w} W · ${recText(e.rec)}`}>
              <Who d={d} id={e.golferId} />
            </Row>
          ))}
        </Card>

        <Card title="Best Partnership" note={`Saturday 2v2 record together, min. ${PARTNERSHIP_MIN_MATCHES} matches`}>
          {pairs.length === 0 && <Empty />}
          {pairs.map((p, i) => (
            <Row key={p.pair.join("|")} rank={pairRanks[i]} stat={`${recText(p.rec)} · ${pct(winPct(p.rec))}`}>
              <Who d={d} id={p.pair[0]} /> & <Who d={d} id={p.pair[1]} />
              <span className="block text-[11px] text-ink/50">{p.years.join(", ")}</span>
            </Row>
          ))}
        </Card>

        <Card title="Best Win %" note={`Career match record, min. ${WIN_PCT_MIN_MATCHES} matches, halves count half`}>
          {pcts.length === 0 && <Empty />}
          {pcts.map((e, i) => (
            <Row key={e.golferId} rank={pctRanks[i]} stat={`${pct(winPct(e.rec))} · ${recText(e.rec)}`}>
              <Who d={d} id={e.golferId} />
            </Row>
          ))}
        </Card>

        <Card title="Hole-in-One Club ⛳">
          {holeInOnes.length === 0 && <Empty />}
          {holeInOnes.map((a) => (
            <Row key={a.id} stat={a.year}>
              <Who d={d} id={a.golfer_id} />
              {a.note && <span className="block text-[11px] text-ink/50">{a.note}</span>}
            </Row>
          ))}
        </Card>
      </div>
    </section>
  );
}
