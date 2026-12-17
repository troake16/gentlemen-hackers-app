-- Run once, after past_trips_2017_2025.sql. Tim's corrected 2016-2018 teams (2026-12-15).
-- 2016: Team Schwacke beat Team Bordino (the result first recorded as 2017).
-- 2017: Team Bordino beat Team Arthur. Winner inferred from the 2017 title marks in the club
--       spreadsheets (CJ Bordino, Roake, Fernandez, Cupples, Schwacke = Team Bordino's roster).
-- 2018: Team Roake beat Team Pinto, rosters filled in.
-- 2026-12-17 (Tim): Pinto did not go in 2017. Josh Kane played 2017 (not 2018), Joe Falco 2018, and
--       "Jeff" (last name to come) 2017; all one-time players. Their teams are placeholders until Tim confirms.
-- Insert/update only.
begin;
create function pg_temp.g(n text) returns uuid language sql stable as $$ select id from golfers where first_name || ' ' || last_name = n $$;
create function pg_temp.t(y int) returns uuid language sql stable as $$ select id from trips where year = y $$;
create function pg_temp.tm(y int, n text) returns uuid language sql stable as $$ select id from teams where trip_id = pg_temp.t(y) and name = n $$;

insert into golfers (first_name, last_name, first_year) select 'Ryan', 'McLaughlin', 2018
  where not exists (select 1 from golfers where first_name = 'Ryan' and last_name = 'McLaughlin');
insert into golfers (first_name, last_name, first_year) select 'Josh', 'Kane', 2017
  where not exists (select 1 from golfers where first_name = 'Josh' and last_name = 'Kane');
insert into golfers (first_name, last_name, first_year) select 'Joe', 'Falco', 2018
  where not exists (select 1 from golfers where first_name = 'Joe' and last_name = 'Falco');
insert into golfers (first_name, last_name, first_year) select 'Jeff', '', 2017
  where not exists (select 1 from golfers where first_name = 'Jeff' and last_name = '');

-- 2016 trip
insert into trips (year, name, location, champion_team_name, notes)
select 2016, 'Ocean City, MD', 'Ocean City, MD', 'Team Schwacke',
  'Team Schwacke beat Team Bordino. Only the result and rosters are known.'
where not exists (select 1 from trips where year = 2016);
insert into teams (trip_id, name, color, captain_id, final_position)
select pg_temp.t(2016), v.n, v.c, pg_temp.g(v.cap), v.pos
from (values ('Team Schwacke', '#1b2a5c', 'Matt Schwacke', 1), ('Team Bordino', '#a3262a', 'Matt Bordino', 2)) v(n, c, cap, pos)
where pg_temp.tm(2016, v.n) is null;
insert into historic_results (trip_id, kind, team_name, value, label)
select pg_temp.t(2016), 'team_finish', v.n, v.pos, v.l
from (values ('Team Schwacke', 1, 'Champions'), ('Team Bordino', 2, 'Runner-up')) v(n, pos, l)
where not exists (select 1 from historic_results where trip_id = pg_temp.t(2016) and kind = 'team_finish' and team_name = v.n);

-- 2017: the empty runner-up becomes Team Arthur, then the winner becomes Team Bordino.
update teams set name = 'Team Arthur', captain_id = pg_temp.g('Pete Arthur') where trip_id = pg_temp.t(2017) and name = 'Team Bordino' and final_position = 2;
update historic_results set team_name = 'Team Arthur' where trip_id = pg_temp.t(2017) and kind = 'team_finish' and team_name = 'Team Bordino';
update teams set name = 'Team Bordino', captain_id = pg_temp.g('CJ Bordino') where trip_id = pg_temp.t(2017) and name = 'Team Schwacke';
update historic_results set team_name = 'Team Bordino' where trip_id = pg_temp.t(2017) and kind = 'team_finish' and team_name = 'Team Schwacke';
update trips set champion_team_name = 'Team Bordino',
  notes = 'Team Bordino beat Team Arthur. Only the result and rosters are known. Josh Kane (Team Arthur) and Jeff, last name to come (Team Bordino), were one-time players; their teams are a placeholder until Tim confirms.'
  where year = 2017;
update trips set notes = 'Team Roake beat Team Pinto. Only the result and rosters are known. Joe Falco (Team Pinto) was a one-time player; his team is a placeholder until Tim confirms.' where year = 2018;

insert into team_members (team_id, golfer_id, trip_id)
select pg_temp.tm(v.y, v.team), pg_temp.g(v.n), pg_temp.t(v.y)
from (values
  (2016, 'Team Bordino', 'Matt Bordino'), (2016, 'Team Bordino', 'Tim Roake'), (2016, 'Team Bordino', 'CJ Bordino'), (2016, 'Team Bordino', 'Steve Fernandez'),
  (2016, 'Team Schwacke', 'Matt Schwacke'), (2016, 'Team Schwacke', 'Joe Orlando'), (2016, 'Team Schwacke', 'Pete Arthur'), (2016, 'Team Schwacke', 'Dave Pinto'),
  (2017, 'Team Bordino', 'CJ Bordino'), (2017, 'Team Bordino', 'Tim Roake'), (2017, 'Team Bordino', 'Steve Fernandez'), (2017, 'Team Bordino', 'Jerry Cupples'), (2017, 'Team Bordino', 'Matt Schwacke'), (2017, 'Team Bordino', 'Jeff '),
  (2017, 'Team Arthur', 'Pete Arthur'), (2017, 'Team Arthur', 'Joe Orlando'), (2017, 'Team Arthur', 'Josh Kane'), (2017, 'Team Arthur', 'Pat McManus'), (2017, 'Team Arthur', 'Nick Simkovich'), (2017, 'Team Arthur', 'Joseph Mastrobattista'),
  (2018, 'Team Roake', 'Tim Roake'), (2018, 'Team Roake', 'CJ Bordino'), (2018, 'Team Roake', 'Nick Simkovich'), (2018, 'Team Roake', 'Matt Calabria'), (2018, 'Team Roake', 'Steve Fernandez'), (2018, 'Team Roake', 'Ryan McLaughlin'),
  (2018, 'Team Pinto', 'Dave Pinto'), (2018, 'Team Pinto', 'Pete Arthur'), (2018, 'Team Pinto', 'Joe Orlando'), (2018, 'Team Pinto', 'Pat McManus'), (2018, 'Team Pinto', 'Joseph Mastrobattista'), (2018, 'Team Pinto', 'Joe Falco')
) v(y, team, n)
on conflict do nothing;

-- "Hacker since": earliest trip on any roster, where that is earlier than what is stored.
update golfers g set first_year = s.y
from (select m.golfer_id, min(t.year) y from team_members m join trips t on t.id = m.trip_id group by 1) s
where s.golfer_id = g.id and s.y < coalesce(g.first_year, 9999);
commit;
