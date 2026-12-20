/** Years that have a trip logo in /public/brand/trips. Others show the club crest. */
export const TRIP_LOGOS = new Set([2016, 2017, 2018, 2019, 2021, 2022, 2023, 2024, 2025, 2026, 2027]);
export const tripLogo = (year: number) => (TRIP_LOGOS.has(year) ? `/brand/trips/${year}.png` : "/brand/crest.png");
