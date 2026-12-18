-- 2017 team logos (from Tim, 2026-12-18).
update public.teams t
set logo_path = v.path
from (values
  (2017, 'Team Arthur',  '/brand/teams/2017/team-arthur.webp'),
  (2017, 'Team Bordino', '/brand/teams/2017/team-bordino.webp')
) as v(year, name, path), public.trips tr
where tr.id = t.trip_id and tr.year = v.year and t.name = v.name;
-- Expect 2 rows updated.
