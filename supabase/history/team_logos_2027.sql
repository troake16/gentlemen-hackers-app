-- 2027 team logos and colors (from Tim, 2026-12-29). Run after the logo files are deployed.
-- Also updates the practice copy of the trip, if there is one.
update public.teams t
set logo_path = v.path, color = v.color
from (values
  ('Team Bordino',        '/brand/teams/2027/team-bordino.webp',        '#1b3768'),
  ('Team Brash',          '/brand/teams/2027/team-brash.webp',          '#141414'),
  ('Team Mastrobattista', '/brand/teams/2027/team-mastrobattista.webp', '#fec505'),
  ('Team Simkovich',      '/brand/teams/2027/team-simkovich.webp',      '#5db909')
) as v(name, path, color), public.trips tr
where tr.id = t.trip_id and tr.year = 2027 and t.name = v.name;
-- Expect 4 rows updated, or 8 with a practice copy.
