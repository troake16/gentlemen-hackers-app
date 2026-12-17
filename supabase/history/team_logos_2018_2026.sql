-- Historic team logos (from Tim, 2026-12-17). Files ship with the app in
-- public/brand/teams/<year>/<slug>.webp; logo_path holds the site path.
-- The 2020 trip is stored as year 2021. Team Pimento (2024) is Pinto's team.
update public.teams t
set logo_path = v.path
from (values
  (2018, 'Team Roake',          '/brand/teams/2018/team-roake.webp'),
  (2018, 'Team Pinto',          '/brand/teams/2018/team-pinto.webp'),
  (2019, 'Team Fernandez',      '/brand/teams/2019/team-fernandez.webp'),
  (2019, 'Team Orlando',        '/brand/teams/2019/team-orlando.webp'),
  (2021, 'Team McManus',        '/brand/teams/2021/team-mcmanus.webp'),
  (2021, 'Team Cupples',        '/brand/teams/2021/team-cupples.webp'),
  (2022, 'Team Mastrobattista', '/brand/teams/2022/team-mastrobattista.webp'),
  (2022, 'Team Simkovich',      '/brand/teams/2022/team-simkovich.webp'),
  (2023, 'Team Bartiromo',      '/brand/teams/2023/team-bartiromo.webp'),
  (2023, 'Team Brash',          '/brand/teams/2023/team-brash.webp'),
  (2024, 'Team Roake',          '/brand/teams/2024/team-roake.webp'),
  (2024, 'Team Arthur',         '/brand/teams/2024/team-arthur.webp'),
  (2024, 'Team Bordino',        '/brand/teams/2024/team-bordino.webp'),
  (2024, 'Team Pimento',        '/brand/teams/2024/team-pimento.webp'),
  (2025, 'Team Cupples',        '/brand/teams/2025/team-cupples.webp'),
  (2025, 'Team Fernandez',      '/brand/teams/2025/team-fernandez.webp'),
  (2025, 'Team Rivera',         '/brand/teams/2025/team-rivera.webp'),
  (2026, 'Team Martin',         '/brand/teams/2026/team-martin.webp'),
  (2026, 'Team McManus',        '/brand/teams/2026/team-mcmanus.webp'),
  (2026, 'Team Nichols',        '/brand/teams/2026/team-nichols.webp'),
  (2026, 'Team Orlando',        '/brand/teams/2026/team-orlando.webp')
) as v(year, name, path), public.trips tr
where tr.id = t.trip_id and tr.year = v.year and t.name = v.name;
-- Expect 21 rows updated.
