# Gentlemen Hackers Golf Club app

Installable PWA for the Gentlemen Hackers Golf Club (est. 2015): year-round club hub plus live
scoring for the annual 16-player, 4-team trip. 2027: Ocean City, MD.

## Stack
- Next.js 16 (App Router) + TypeScript + Tailwind CSS 4 + Lucide icons
- Supabase: Postgres, Realtime (live leaderboard and wall), Auth (email OTP, Google), Storage (avatars, photos, logos)
- Vercel hosting
- Vitest for the scoring engine

## Tournament rules encoded (all GROSS, no handicaps)
| Day | Format | Points |
| --- | --- | --- |
| Fri | 4-man team scramble | Places pay N..1 (4-3-2-1 with 4 teams); tied teams split evenly |
| Sat | Two pairs per foursome, same pairs all 18. Holes 1-6 2-man scramble, 7-12 four-ball, 13-18 modified alt shot | 1 pt per 6-hole match play mini-match, 0.5 each if halved |
| Sun | Four golfers per foursome, seeded by team standing. 1v4 & 2v3, then 1v3 & 2v4, then 1v2 & 3v4 | 1 pt per 6-hole singles match |

All 6 holes of every mini-match are played even after it's clinched.
Weekend tie-breakers: total points, then Sat/Sun match record, then holes won in Sat/Sun matches.
The engine (`src/lib/scoring`) supports any even number of teams (e.g. 5 teams / 20 golfers).

## Layout
- `src/lib/score-queue.ts` scores saved without signal; `QueueSender` in the layout sends them from any page
- `src/lib/scoring/` pure, tested scoring engine (`npm test`)
- `supabase/migrations/` database schema, row level security, realtime, storage buckets
- `src/app/` pages: Home, Leaderboard, Score, Trip, Clubhouse wall, Club (members, records, archive), Admin
- `src/app/news/`, `src/app/admin/news/` articles: drafts only the admin can read, and publishing posts to the Clubhouse (a database trigger)
- `public/brand/` crest and past trip logos

## Local setup
```bash
npm install
cp .env.example .env.local   # fill in Supabase keys
npm run dev
npm test
npm run lint && npm run typecheck
```
GitHub runs all of these plus a production build on every pull request (`.github/workflows/ci.yml`).

## Database
Apply `supabase/migrations/*.sql` with the Supabase CLI (`supabase db push`) or paste into the SQL editor.
Then add yourself as admin:
```sql
insert into golfers (email, role, first_name, last_name) values ('you@example.com', 'admin', 'First', 'Last');
```
Anyone whose email is in `golfers` can sign in; signing in links their account automatically.

## Practice mode and test builds
Admin > Practice mode swaps the active trip for a hidden copy (`trips.is_practice`) that only the admin can
see or change. Scores, rosters and Clubhouse posts made there stay there, and nothing is pushed to phones.
- The app sends an `x-practice: 1` header while it's on (`src/lib/practice.ts`); restrictive RLS policies in
  `supabase/migrations/20261222000100_practice_mode.sql` do the separating.
- A new table that belongs to a trip must be added to the policy list in that migration's pattern.
- Vercel previews use the same database, so test a branch by opening its preview and going to practice mode.
  Database changes still reach everyone: keep them additive.
