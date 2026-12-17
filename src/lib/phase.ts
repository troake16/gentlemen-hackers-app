import type { Round, Trip } from "@/lib/db";

export type TripPhase =
  | { kind: "pre" }
  /** A trip day. `round` is today's round, if there is one; `next` is the next round after today. */
  | { kind: "day"; round: Round | null; next: Round | null }
  | { kind: "post" };

/** Where the trip stands on `today` (YYYY-MM-DD, phone's time zone). */
export function tripPhase(trip: Pick<Trip, "start_date" | "end_date">, rounds: Round[], today: string): TripPhase {
  const dated = rounds.filter((r) => r.play_date).sort((a, b) => a.play_date!.localeCompare(b.play_date!));
  const start = trip.start_date ?? dated[0]?.play_date ?? null;
  const end = trip.end_date ?? dated.at(-1)?.play_date ?? null;
  if (!start || today < start) return { kind: "pre" };
  const lastRound = dated.at(-1);
  if ((end && today > end) || (lastRound && lastRound.locked && today >= lastRound.play_date!)) return { kind: "post" };
  return {
    kind: "day",
    round: dated.find((r) => r.play_date === today) ?? null,
    next: dated.find((r) => r.play_date! > today) ?? null,
  };
}
