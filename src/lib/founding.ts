import type { Trip } from "@/lib/db";
import type { ClubData } from "@/lib/history";

/** 2015: the founding trip. No competition, so it counts as a trip played but never toward titles or records. */
export const FOUNDING_YEAR = 2015;

export const isFoundingTrip = (trip: Pick<Trip, "year"> | undefined | null) => trip?.year === FOUNDING_YEAR;

/** The "Original 6": everyone on the founding trip's roster. */
export function originalSix(d: ClubData): Set<string> {
  const trip = d.trips.find(isFoundingTrip);
  if (!trip) return new Set();
  const teams = new Set(d.teams.filter((t) => t.trip_id === trip.id).map((t) => t.id));
  return new Set(d.members.filter((m) => teams.has(m.team_id)).map((m) => m.golfer_id));
}
