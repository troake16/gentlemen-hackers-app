/**
 * Placeholder for the active trip until Supabase is connected.
 * TODO: replace with the `trips` row where is_active = true.
 */
export const ACTIVE_TRIP = {
  year: 2027,
  name: "Ocean City, MD",
  // Exact date TBD. Admin will set `trips.first_tee_at`.
  firstTeeAt: "2027-04-23T08:00:00-04:00",
  rounds: [
    { day: "Friday", format: "4-Man Team Scramble", course: "Ocean Pines Golf Club", tees: "Green" },
    { day: "Saturday", format: "2v2 Rotating Formats", course: "River Run Golf Club", tees: "White" },
    { day: "Sunday", format: "1v1 Rotating Singles", course: "Bear Trap Dunes", tees: "Blue/White Combo" },
  ],
};
