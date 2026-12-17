-- Run once. The 2015 founding trip (Tim, 2026-12-17): the "Original 6" went before the club
-- had a name or a competition. The Gentlemen Hackers officially began in 2016.
-- No champion, standings or results, so it adds trips played but nothing to titles or records.
-- The app treats the 2015 trip as the founding trip (FOUNDING_YEAR in src/lib/founding.ts).
-- Insert/update only.
begin;
create function pg_temp.g(n text) returns uuid language sql stable as $$ select id from golfers where first_name || ' ' || last_name = n $$;

insert into trips (year, name, location, notes)
select 2015, 'The Founding Trip', 'Ocean City, MD',
  'No formal competition this year: just the Original 6 and a lot of golf. The Gentlemen Hackers officially began in 2016.'
where not exists (select 1 from trips where year = 2015);

insert into teams (trip_id, name, color)
select t.id, 'The Original 6', '#1b2a5c' from trips t
where t.year = 2015 and not exists (select 1 from teams where trip_id = t.id and name = 'The Original 6');

insert into team_members (team_id, golfer_id, trip_id)
select tm.id, pg_temp.g(n), tm.trip_id
from teams tm join trips t on t.id = tm.trip_id and t.year = 2015 and tm.name = 'The Original 6'
cross join unnest(array['Tim Roake', 'Pete Arthur', 'CJ Bordino', 'Matt Bordino', 'Dave Pinto', 'Matt Schwacke']) as n
where pg_temp.g(n) is not null
  and not exists (select 1 from team_members m where m.team_id = tm.id and m.golfer_id = pg_temp.g(n));

-- Hacker since 2015 for all six (Schwacke was 2016).
update golfers set first_year = 2015
where first_name || ' ' || last_name in ('Tim Roake', 'Pete Arthur', 'CJ Bordino', 'Matt Bordino', 'Dave Pinto', 'Matt Schwacke')
  and (first_year is null or first_year > 2015);
commit;
