-- Past trip archive, 2017-2025, loaded from Tim's club spreadsheets (GHGC 2019-2025).
-- Already applied to the live project on 2026-12-15. Kept here as the record of what was loaded.
-- Re-runnable: clears and rebuilds teams and historic results for 2017-2025 only (2026+ untouched).
--
-- Standardized to current scoring (1 pt per 6-hole match, Friday 4-3-2-1):
--   2019, 2021: already 1 pt per 6-hole match; unchanged.
--   2022, 2023: dropped the old Saturday bonus point. Saturday segments were decided on
--               6-hole stroke totals (the sheets kept no hole-by-hole scores).
--   2024: Sat and Sun re-scored as match play from hole scores; Sunday re-paired by current
--         seeding (team standings after Sat: 1v4/2v3, 1v3/2v4, 1v2/3v4).
--   2025: stroke play converted to match play from hole scores; Friday 4-3-2 for three teams;
--         Sunday re-paired by seeding, teammate-vs-teammate segments carry no point.
-- MVP = most points on the winning team (Tim); 2017/2018 MVPs unknown.
-- Confirmed by Tim: "Carmine Bordino" in the sheets = golfer "CJ Bordino". The "2020" trip is stored
-- as year 2021 (played April 2021). 2017/2018 rosters are partial (from trophy marks).
begin;
create function pg_temp.g(n text) returns uuid language sql stable as $$ select id from golfers where first_name || ' ' || last_name = n $$;
create function pg_temp.t(y int) returns uuid language sql stable as $$ select id from trips where year = y $$;
create function pg_temp.tm(y int, n text) returns uuid language sql stable as $$ select id from teams where trip_id = pg_temp.t(y) and name = n $$;
update golfers set last_name = 'Mastrobattista' where last_name = 'Mastrobasttista';
insert into golfers (first_name, last_name, first_year) select 'Dave', 'Pinto', 2015 where not exists (select 1 from golfers where first_name = 'Dave' and last_name = 'Pinto');
insert into golfers (first_name, last_name, first_year) select 'John', 'Dougherty', 2019 where not exists (select 1 from golfers where first_name = 'John' and last_name = 'Dougherty');
insert into golfers (first_name, last_name, first_year) select 'Steve', 'Mikulka', 2019 where not exists (select 1 from golfers where first_name = 'Steve' and last_name = 'Mikulka');
insert into golfers (first_name, last_name, first_year) select 'Matt', 'Calabria', 2019 where not exists (select 1 from golfers where first_name = 'Matt' and last_name = 'Calabria');
insert into golfers (first_name, last_name, first_year) select 'Matt', 'Schwacke', 2017 where not exists (select 1 from golfers where first_name = 'Matt' and last_name = 'Schwacke');
insert into golfers (first_name, last_name, first_year) select 'Seth', 'Baumiller', 2021 where not exists (select 1 from golfers where first_name = 'Seth' and last_name = 'Baumiller');
insert into golfers (first_name, last_name, first_year) select 'Mike', 'Dolan', 2022 where not exists (select 1 from golfers where first_name = 'Mike' and last_name = 'Dolan');
insert into golfers (first_name, last_name, first_year) select 'Allen', 'Robinson', 2022 where not exists (select 1 from golfers where first_name = 'Allen' and last_name = 'Robinson');
insert into golfers (first_name, last_name, first_year) select 'Ryan', 'Apperson', 2023 where not exists (select 1 from golfers where first_name = 'Ryan' and last_name = 'Apperson');
insert into golfers (first_name, last_name, first_year) select 'Mike', 'Giannone', 2023 where not exists (select 1 from golfers where first_name = 'Mike' and last_name = 'Giannone');
insert into golfers (first_name, last_name, first_year) select 'Brian', 'Martin', 2024 where not exists (select 1 from golfers where first_name = 'Brian' and last_name = 'Martin');
insert into golfers (first_name, last_name, first_year) select 'Chris', 'Shore', 2024 where not exists (select 1 from golfers where first_name = 'Chris' and last_name = 'Shore');
insert into golfers (first_name, last_name, first_year) select 'Matt', 'Nichay', 2024 where not exists (select 1 from golfers where first_name = 'Matt' and last_name = 'Nichay');
update golfers set first_year = 2019 where first_name = 'Jerry' and last_name = 'Bartiromo' and first_year is null;
update golfers set first_year = 2017 where first_name = 'Joseph' and last_name = 'Mastrobattista' and first_year is null;
update golfers set first_year = 2017 where first_name = 'Nick' and last_name = 'Simkovich' and first_year is null;
update golfers set first_year = 2015 where first_name = 'CJ' and last_name = 'Bordino' and first_year is null;
update golfers set first_year = 2022 where first_name = 'George' and last_name = 'Martin' and first_year is null;
update golfers set first_year = 2017 where first_name = 'Jerry' and last_name = 'Cupples' and first_year is null;
update golfers set first_year = 2019 where first_name = 'Scott' and last_name = 'Brash' and first_year is null;
update golfers set first_year = 2016 where first_name = 'Steve' and last_name = 'Fernandez' and first_year is null;
update golfers set first_year = 2023 where first_name = 'Jamie' and last_name = 'Rivera' and first_year is null;
update golfers set first_year = 2015 where first_name = 'Matt' and last_name = 'Bordino' and first_year is null;
update golfers set first_year = 2017 where first_name = 'Pat' and last_name = 'McManus' and first_year is null;
update golfers set first_year = 2016 where first_name = 'Joe' and last_name = 'Orlando' and first_year is null;
update golfers set first_year = 2023 where first_name = 'Buster' and last_name = 'Nichols' and first_year is null;
delete from historic_results where trip_id in (select id from trips where year in (2017,2018,2019,2021,2022,2023,2024,2025));
delete from teams where trip_id in (select id from trips where year in (2017,2018,2019,2021,2022,2023,2024,2025));
insert into trips (year, name, location, start_date, end_date, champion_team_name, mvp_golfer_id, notes) values (2017, 'Ocean City, MD', 'Ocean City, MD', null, null, 'Team Schwacke', null, 'Team Schwacke beat Team Bordino. Only the result is known so far; full rosters still to be added. Partial Schwacke roster comes from the trophy marks in the 2022-2025 club spreadsheets.') on conflict (year) do update set name = excluded.name, location = excluded.location, start_date = coalesce(trips.start_date, excluded.start_date), end_date = coalesce(trips.end_date, excluded.end_date), champion_team_name = excluded.champion_team_name, mvp_golfer_id = excluded.mvp_golfer_id, notes = excluded.notes;
insert into trips (year, name, location, start_date, end_date, champion_team_name, mvp_golfer_id, notes) values (2018, 'Ocean City, MD', 'Ocean City, MD', null, null, 'Team Roake', null, 'Team Roake beat Team Pinto. Only the result is known so far; full rosters still to be added. Partial Roake roster comes from the trophy marks in the 2022-2025 club spreadsheets.')
  on conflict (year) do update set name = excluded.name, location = excluded.location, start_date = coalesce(trips.start_date, excluded.start_date), end_date = coalesce(trips.end_date, excluded.end_date), champion_team_name = excluded.champion_team_name, mvp_golfer_id = excluded.mvp_golfer_id, notes = excluded.notes;
insert into trips (year, name, location, start_date, end_date, champion_team_name, mvp_golfer_id, notes) values (2019, 'Ocean City, MD', 'Ocean City, MD', '2019-04-12', '2019-04-14', 'Team Orlando', pg_temp.g('Scott Brash'), 'Two teams of 8. Sat 2v2 at Ocean Pines GC, Sun 1v1 singles at Bear Trap Dunes, each match three 6-hole points. No Friday team event. Already matched current points (1 per 6-hole match), so no changes.')
  on conflict (year) do update set name = excluded.name, location = excluded.location, start_date = coalesce(trips.start_date, excluded.start_date), end_date = coalesce(trips.end_date, excluded.end_date), champion_team_name = excluded.champion_team_name, mvp_golfer_id = excluded.mvp_golfer_id, notes = excluded.notes;
insert into trips (year, name, location, start_date, end_date, champion_team_name, mvp_golfer_id, notes) values (2021, 'Ocean City, MD (2020 trip)', 'Ocean City, MD', '2021-04-16', '2021-04-18', 'Team McManus', null, 'The 2020 trip, postponed to April 2021 by COVID. Sat 2v2 at Ocean Pines GC, Sun 1v1 at Bear Trap Dunes. Finished 13.5-13.5 and Team McManus won the tiebreaker. Pat McManus could not make it; the team kept his name and Tim Roake captained. Co-MVPs: Pete Arthur and Steve Fernandez.')
  on conflict (year) do update set name = excluded.name, location = excluded.location, start_date = coalesce(trips.start_date, excluded.start_date), end_date = coalesce(trips.end_date, excluded.end_date), champion_team_name = excluded.champion_team_name, mvp_golfer_id = excluded.mvp_golfer_id, notes = excluded.notes;
insert into trips (year, name, location, start_date, end_date, champion_team_name, mvp_golfer_id, notes) values (2022, 'Ocean City, MD', 'Ocean City, MD', '2022-04-22', '2022-04-24', 'Team Simkovich', pg_temp.g('Scott Brash'), 'Two teams of 8. Sat 2v2 at OCGC Newport Bay, Sun 1v1 at Bear Trap Dunes. Standardized: dropped the old Saturday bonus point (one half point each way), so 24.5-12.5 became 24-12. Saturday 6-hole points were decided on 6-hole stroke totals (no hole-by-hole scores kept).')
  on conflict (year) do update set name = excluded.name, location = excluded.location, start_date = coalesce(trips.start_date, excluded.start_date), end_date = coalesce(trips.end_date, excluded.end_date), champion_team_name = excluded.champion_team_name, mvp_golfer_id = excluded.mvp_golfer_id, notes = excluded.notes;
insert into trips (year, name, location, start_date, end_date, champion_team_name, mvp_golfer_id, notes) values (2023, 'Ocean City, MD', 'Ocean City, MD', '2023-04-21', '2023-04-23', 'Team Brash', pg_temp.g('Nick Simkovich'), 'Two teams of 8. Sat 2v2 at River Run, Sun 1v1 at Bear Trap Dunes. Standardized: dropped the old Saturday bonus point (1 to Brash), so 23-14 became 22-14. Saturday 6-hole points were decided on 6-hole stroke totals (no hole-by-hole scores kept).')
  on conflict (year) do update set name = excluded.name, location = excluded.location, start_date = coalesce(trips.start_date, excluded.start_date), end_date = coalesce(trips.end_date, excluded.end_date), champion_team_name = excluded.champion_team_name, mvp_golfer_id = excluded.mvp_golfer_id, notes = excluded.notes;
insert into trips (year, name, location, start_date, end_date, champion_team_name, mvp_golfer_id, notes) values (2024, 'Ocean City, MD', 'Ocean City, MD', '2024-04-12', '2024-04-14', 'Team Bordino', pg_temp.g('Jamie Rivera'), 'Fri scramble at Glen Riddle War Admiral, Sat 2v2 at Eagles Landing (Four-Ball, Scramble, Alt Shot by 6 holes), Sun singles at Bear Trap Dunes. Standardized from the hole-by-hole scores: Saturday and Sunday 6-hole points re-scored as match play (holes won), and Sunday re-paired by current seeding (team standings after Saturday: 1v4/2v3, 1v3/2v4, 1v2/3v4). Dave Pinto could not make it, so Team Pinto became Team Pimento. Original app totals: Bordino 16.5, Arthur 11, Pimento 9.5, Roake 9.')
  on conflict (year) do update set name = excluded.name, location = excluded.location, start_date = coalesce(trips.start_date, excluded.start_date), end_date = coalesce(trips.end_date, excluded.end_date), champion_team_name = excluded.champion_team_name, mvp_golfer_id = excluded.mvp_golfer_id, notes = excluded.notes;
insert into trips (year, name, location, start_date, end_date, champion_team_name, mvp_golfer_id, notes) values (2025, 'Myrtle Beach, SC', 'Myrtle Beach, SC', '2025-04-04', '2025-04-06', 'Team Fernandez', pg_temp.g('Jerry Bartiromo'), 'Three teams of 4. Fri scramble at Arrowhead CC, Sat 2v2 at Tidewater, Sun singles at MBN Kings North. Played as stroke play; converted to match play from the hole-by-hole scores. Friday: 4-3-2 for three teams. Sunday: each foursome re-paired by current seeding; the three teammate-vs-teammate 6-hole matches carry no point. MVP: Jerry Bartiromo. Fernandez also had the lowest total strokes, so the champion is the same either way.')
  on conflict (year) do update set name = excluded.name, location = excluded.location, start_date = coalesce(trips.start_date, excluded.start_date), end_date = coalesce(trips.end_date, excluded.end_date), champion_team_name = excluded.champion_team_name, mvp_golfer_id = excluded.mvp_golfer_id, notes = excluded.notes;
insert into teams (trip_id, name, color, final_position, captain_id) values (pg_temp.t(2017), 'Team Schwacke', '#1b2a5c', 1, pg_temp.g('Matt Schwacke'));
insert into historic_results (trip_id, kind, team_name, value, label, details) values (pg_temp.t(2017), 'team_finish', 'Team Schwacke', 1, 'Champions', '{}');
insert into teams (trip_id, name, color, final_position, captain_id) values (pg_temp.t(2017), 'Team Bordino', '#a3262a', 2, null);
insert into historic_results (trip_id, kind, team_name, value, label, details) values (pg_temp.t(2017), 'team_finish', 'Team Bordino', 2, 'Runner-up', '{}');
insert into teams (trip_id, name, color, final_position, captain_id) values (pg_temp.t(2018), 'Team Roake', '#1b2a5c', 1, pg_temp.g('Tim Roake'));
insert into historic_results (trip_id, kind, team_name, value, label, details) values (pg_temp.t(2018), 'team_finish', 'Team Roake', 1, 'Champions', '{}');
insert into teams (trip_id, name, color, final_position, captain_id) values (pg_temp.t(2018), 'Team Pinto', '#a3262a', 2, pg_temp.g('Dave Pinto'));
insert into historic_results (trip_id, kind, team_name, value, label, details) values (pg_temp.t(2018), 'team_finish', 'Team Pinto', 2, 'Runner-up', '{}');
insert into teams (trip_id, name, color, final_position, final_points, captain_id) values (pg_temp.t(2019), 'Team Orlando', '#1b2a5c', 1, 21.5, pg_temp.g('Joe Orlando'));
insert into historic_results (trip_id, kind, team_name, value, label, details) values (pg_temp.t(2019), 'team_record', 'Team Orlando', 21.5, '18-11-7', jsonb_build_object('wins', 18, 'losses', 11, 'halves', 7, 'position', 1));
insert into teams (trip_id, name, color, final_position, final_points, captain_id) values (pg_temp.t(2019), 'Team Fernandez', '#a3262a', 2, 14.5, pg_temp.g('Steve Fernandez'));
insert into historic_results (trip_id, kind, team_name, value, label, details) values (pg_temp.t(2019), 'team_record', 'Team Fernandez', 14.5, '11-18-7', jsonb_build_object('wins', 11, 'losses', 18, 'halves', 7, 'position', 2));
insert into teams (trip_id, name, color, final_position, final_points, captain_id) values (pg_temp.t(2021), 'Team McManus', '#1b2a5c', 1, 13.5, pg_temp.g('Tim Roake'));
insert into historic_results (trip_id, kind, team_name, value, label, details) values (pg_temp.t(2021), 'team_record', 'Team McManus', 13.5, '11-11-5', jsonb_build_object('wins', 11, 'losses', 11, 'halves', 5, 'position', 1));
insert into teams (trip_id, name, color, final_position, final_points, captain_id) values (pg_temp.t(2021), 'Team Cupples', '#a3262a', 2, 13.5, pg_temp.g('Jerry Cupples'));
insert into historic_results (trip_id, kind, team_name, value, label, details) values (pg_temp.t(2021), 'team_record', 'Team Cupples', 13.5, '11-11-5', jsonb_build_object('wins', 11, 'losses', 11, 'halves', 5, 'position', 2));
insert into teams (trip_id, name, color, final_position, final_points, captain_id) values (pg_temp.t(2022), 'Team Simkovich', '#1b2a5c', 1, 24, pg_temp.g('Nick Simkovich'));
insert into historic_results (trip_id, kind, team_name, value, label, details) values (pg_temp.t(2022), 'team_record', 'Team Simkovich', 24, '22-10-4', jsonb_build_object('wins', 22, 'losses', 10, 'halves', 4, 'position', 1));
insert into teams (trip_id, name, color, final_position, final_points, captain_id) values (pg_temp.t(2022), 'Team Mastrobattista', '#a3262a', 2, 12, pg_temp.g('Joseph Mastrobattista'));
insert into historic_results (trip_id, kind, team_name, value, label, details) values (pg_temp.t(2022), 'team_record', 'Team Mastrobattista', 12, '10-22-4', jsonb_build_object('wins', 10, 'losses', 22, 'halves', 4, 'position', 2));
insert into teams (trip_id, name, color, final_position, final_points, captain_id) values (pg_temp.t(2023), 'Team Brash', '#1b2a5c', 1, 22, pg_temp.g('Scott Brash'));
insert into historic_results (trip_id, kind, team_name, value, label, details) values (pg_temp.t(2023), 'team_record', 'Team Brash', 22, '20-12-4', jsonb_build_object('wins', 20, 'losses', 12, 'halves', 4, 'position', 1));
insert into teams (trip_id, name, color, final_position, final_points, captain_id) values (pg_temp.t(2023), 'Team Bartiromo', '#a3262a', 2, 14, pg_temp.g('Jerry Bartiromo'));
insert into historic_results (trip_id, kind, team_name, value, label, details) values (pg_temp.t(2023), 'team_record', 'Team Bartiromo', 14, '12-20-4', jsonb_build_object('wins', 12, 'losses', 20, 'halves', 4, 'position', 2));
insert into teams (trip_id, name, color, final_position, final_points, captain_id) values (pg_temp.t(2024), 'Team Bordino', '#1b2a5c', 1, 18.5, pg_temp.g('CJ Bordino'));
insert into historic_results (trip_id, kind, team_name, value, label, details) values (pg_temp.t(2024), 'team_record', 'Team Bordino', 18.5, '12-1-5', jsonb_build_object('wins', 12, 'losses', 1, 'halves', 5, 'position', 1));
insert into teams (trip_id, name, color, final_position, final_points, captain_id) values (pg_temp.t(2024), 'Team Arthur', '#a3262a', 2, 11.5, pg_temp.g('Pete Arthur'));
insert into historic_results (trip_id, kind, team_name, value, label, details) values (pg_temp.t(2024), 'team_record', 'Team Arthur', 11.5, '7-7-4', jsonb_build_object('wins', 7, 'losses', 7, 'halves', 4, 'position', 2));
insert into teams (trip_id, name, color, final_position, final_points, captain_id) values (pg_temp.t(2024), 'Team Pimento', '#2f7d4a', 3, 8.5, null);
insert into historic_results (trip_id, kind, team_name, value, label, details) values (pg_temp.t(2024), 'team_record', 'Team Pimento', 8.5, '7-10-1', jsonb_build_object('wins', 7, 'losses', 10, 'halves', 1, 'position', 3));
insert into teams (trip_id, name, color, final_position, final_points, captain_id) values (pg_temp.t(2024), 'Team Roake', '#b08d3c', 4, 7.5, pg_temp.g('Tim Roake'));
insert into historic_results (trip_id, kind, team_name, value, label, details) values (pg_temp.t(2024), 'team_record', 'Team Roake', 7.5, '3-11-4', jsonb_build_object('wins', 3, 'losses', 11, 'halves', 4, 'position', 4)),
  (pg_temp.t(2024), 'friday_scramble', 'Team Roake', 2.5, 'T2', jsonb_build_object('course', 'Glen Riddle - War Admiral', 'to_par', -2)),
  (pg_temp.t(2024), 'friday_scramble', 'Team Arthur', 2.5, 'T2', jsonb_build_object('course', 'Glen Riddle - War Admiral', 'to_par', -2)),
  (pg_temp.t(2024), 'friday_scramble', 'Team Bordino', 4, '1st', jsonb_build_object('course', 'Glen Riddle - War Admiral', 'to_par', -3)),
  (pg_temp.t(2024), 'friday_scramble', 'Team Pimento', 1, '4th', jsonb_build_object('course', 'Glen Riddle - War Admiral', 'to_par', -1));
insert into teams (trip_id, name, color, final_position, final_points, captain_id) values (pg_temp.t(2025), 'Team Fernandez', '#1b2a5c', 1, 13, pg_temp.g('Steve Fernandez'));
insert into historic_results (trip_id, kind, team_name, value, label, details) values (pg_temp.t(2025), 'team_record', 'Team Fernandez', 13, '8-4-4', jsonb_build_object('wins', 8, 'losses', 4, 'halves', 4, 'position', 1));
insert into teams (trip_id, name, color, final_position, final_points, captain_id) values (pg_temp.t(2025), 'Team Cupples', '#a3262a', 2, 11.5, pg_temp.g('Jerry Cupples'));
insert into historic_results (trip_id, kind, team_name, value, label, details) values (pg_temp.t(2025), 'team_record', 'Team Cupples', 11.5, '6-7-3', jsonb_build_object('wins', 6, 'losses', 7, 'halves', 3, 'position', 2));
insert into teams (trip_id, name, color, final_position, final_points, captain_id) values (pg_temp.t(2025), 'Team Rivera', '#2f7d4a', 3, 8.5, pg_temp.g('Jamie Rivera'));
insert into historic_results (trip_id, kind, team_name, value, label, details) values (pg_temp.t(2025), 'team_record', 'Team Rivera', 8.5, '6-9-1', jsonb_build_object('wins', 6, 'losses', 9, 'halves', 1, 'position', 3)),
  (pg_temp.t(2025), 'friday_scramble', 'Team Cupples', 4, '1st', jsonb_build_object('course', 'Arrowhead Country Club', 'to_par', -3)),
  (pg_temp.t(2025), 'friday_scramble', 'Team Rivera', 2, '3rd', jsonb_build_object('course', 'Arrowhead Country Club', 'to_par', 2)),
  (pg_temp.t(2025), 'friday_scramble', 'Team Fernandez', 3, '2nd', jsonb_build_object('course', 'Arrowhead Country Club', 'to_par', 1));
insert into team_members (team_id, golfer_id, trip_id)
select pg_temp.tm(y, 'Team ' || team), pg_temp.g(n), pg_temp.t(y) from (values
  (2017,'Schwacke','Matt Schwacke'),
  (2017,'Schwacke','Jerry Cupples'),
  (2017,'Schwacke','CJ Bordino'),
  (2017,'Schwacke','Tim Roake'),
  (2017,'Schwacke','Steve Fernandez'),
  (2018,'Roake','Tim Roake'),
  (2018,'Roake','CJ Bordino'),
  (2018,'Roake','Nick Simkovich'),
  (2018,'Roake','Steve Fernandez'),
  (2018,'Pinto','Dave Pinto'),
  (2019,'Orlando','Pat McManus'),
  (2019,'Orlando','Joe Orlando'),
  (2019,'Orlando','Pete Arthur'),
  (2019,'Orlando','Scott Brash'),
  (2019,'Orlando','Jerry Bartiromo'),
  (2019,'Orlando','John Dougherty'),
  (2019,'Orlando','Matt Schwacke'),
  (2019,'Orlando','Steve Mikulka'),
  (2019,'Fernandez','Jerry Cupples'),
  (2019,'Fernandez','CJ Bordino'),
  (2019,'Fernandez','Tim Roake'),
  (2019,'Fernandez','Matt Calabria'),
  (2019,'Fernandez','Joseph Mastrobattista'),
  (2019,'Fernandez','Nick Simkovich'),
  (2019,'Fernandez','Steve Fernandez'),
  (2019,'Fernandez','Dave Pinto'),
  (2021,'McManus','Pat McManus'),
  (2021,'McManus','Joe Orlando'),
  (2021,'McManus','Tim Roake'),
  (2021,'McManus','Pete Arthur'),
  (2021,'McManus','Jerry Bartiromo'),
  (2021,'McManus','Matt Calabria'),
  (2021,'McManus','Steve Fernandez'),
  (2021,'Cupples','Jerry Cupples'),
  (2021,'Cupples','CJ Bordino'),
  (2021,'Cupples','Scott Brash'),
  (2021,'Cupples','Joseph Mastrobattista'),
  (2021,'Cupples','Nick Simkovich'),
  (2021,'Cupples','Seth Baumiller'),
  (2022,'Simkovich','Joe Orlando'),
  (2022,'Simkovich','Pete Arthur'),
  (2022,'Simkovich','Scott Brash'),
  (2022,'Simkovich','Nick Simkovich'),
  (2022,'Simkovich','George Martin'),
  (2022,'Simkovich','Steve Mikulka'),
  (2022,'Simkovich','Dave Pinto'),
  (2022,'Simkovich','Allen Robinson'),
  (2022,'Mastrobattista','Jerry Cupples'),
  (2022,'Mastrobattista','Pat McManus'),
  (2022,'Mastrobattista','CJ Bordino'),
  (2022,'Mastrobattista','Tim Roake'),
  (2022,'Mastrobattista','Jerry Bartiromo'),
  (2022,'Mastrobattista','Mike Dolan'),
  (2022,'Mastrobattista','Joseph Mastrobattista'),
  (2022,'Mastrobattista','Steve Fernandez'),
  (2023,'Brash','Scott Brash'),
  (2023,'Brash','Pete Arthur'),
  (2023,'Brash','Joseph Mastrobattista'),
  (2023,'Brash','Nick Simkovich'),
  (2023,'Brash','Joe Orlando'),
  (2023,'Brash','Pat McManus'),
  (2023,'Brash','Buster Nichols'),
  (2023,'Brash','Ryan Apperson'),
  (2023,'Bartiromo','Tim Roake'),
  (2023,'Bartiromo','Jerry Bartiromo'),
  (2023,'Bartiromo','CJ Bordino'),
  (2023,'Bartiromo','Dave Pinto'),
  (2023,'Bartiromo','Steve Fernandez'),
  (2023,'Bartiromo','Jamie Rivera'),
  (2023,'Bartiromo','Jerry Cupples'),
  (2023,'Bartiromo','Mike Giannone'),
  (2024,'Bordino','CJ Bordino'),
  (2024,'Bordino','Nick Simkovich'),
  (2024,'Bordino','Joe Orlando'),
  (2024,'Bordino','Jamie Rivera'),
  (2024,'Arthur','Pete Arthur'),
  (2024,'Arthur','Joseph Mastrobattista'),
  (2024,'Arthur','Chris Shore'),
  (2024,'Arthur','Pat McManus'),
  (2024,'Pimento','Scott Brash'),
  (2024,'Pimento','Jerry Bartiromo'),
  (2024,'Pimento','Buster Nichols'),
  (2024,'Pimento','Matt Nichay'),
  (2024,'Roake','Tim Roake'),
  (2024,'Roake','Brian Martin'),
  (2024,'Roake','Jerry Cupples'),
  (2024,'Roake','George Martin'),
  (2025,'Fernandez','Jerry Bartiromo'),
  (2025,'Fernandez','Nick Simkovich'),
  (2025,'Fernandez','Scott Brash'),
  (2025,'Fernandez','Steve Fernandez'),
  (2025,'Cupples','Joseph Mastrobattista'),
  (2025,'Cupples','CJ Bordino'),
  (2025,'Cupples','Jerry Cupples'),
  (2025,'Cupples','Matt Bordino'),
  (2025,'Rivera','Tim Roake'),
  (2025,'Rivera','George Martin'),
  (2025,'Rivera','Pete Arthur'),
  (2025,'Rivera','Jamie Rivera')
) v(y, team, n);
create function pg_temp.n(i int) returns uuid language sql stable as $$ select pg_temp.g((array['Pat McManus','Joe Orlando','Pete Arthur','Scott Brash','Jerry Bartiromo','John Dougherty','Matt Schwacke','Steve Mikulka','Jerry Cupples','CJ Bordino','Tim Roake','Matt Calabria','Joseph Mastrobattista','Nick Simkovich','Steve Fernandez','Dave Pinto','Seth Baumiller','Mike Dolan','George Martin','Allen Robinson','Buster Nichols','Ryan Apperson','Jamie Rivera','Mike Giannone','Brian Martin','Matt Nichay','Chris Shore','Matt Bordino'])[i]) $$;
insert into historic_results (trip_id, kind, golfer_id, team_name, value, label, details)
select pg_temp.t(y), 'player_weekend', pg_temp.n(n), 'Team ' || team, pts, w || '-' || l || '-' || h, jsonb_build_object('wins', w, 'losses', l, 'halves', h)
from (values
  (2019,1,'Orlando',5.5,5,0,1),
  (2019,2,'Orlando',4,3,1,2),
  (2019,3,'Orlando',5,5,1,0),
  (2019,4,'Orlando',7,6,1,2),
  (2019,5,'Orlando',1.5,1,4,1),
  (2019,6,'Orlando',1,0,4,2),
  (2019,7,'Orlando',2,2,4,0),
  (2019,8,'Orlando',2,2,1,0),
  (2019,9,'Fernandez',0.5,0,5,1),
  (2019,10,'Fernandez',6,6,0,0),
  (2019,11,'Fernandez',1,1,5,0),
  (2019,12,'Fernandez',2,1,3,2),
  (2019,13,'Fernandez',3,2,2,2),
  (2019,14,'Fernandez',2.5,2,3,1),
  (2019,15,'Fernandez',2,1,3,2),
  (2019,16,'Fernandez',3,3,3,0),
  (2021,9,'Cupples',1,1,5,0),
  (2021,10,'Cupples',2,1,3,2),
  (2021,4,'Cupples',3.5,3,2,1),
  (2021,13,'Cupples',4.5,4,1,1),
  (2021,14,'Cupples',4,3,1,2),
  (2021,17,'Cupples',2.5,2,3,1),
  (2021,1,'McManus',0,0,0,0),
  (2021,2,'McManus',3.5,3,2,1),
  (2021,11,'McManus',2,2,4,0),
  (2021,3,'McManus',4.5,4,1,1),
  (2021,5,'McManus',2,1,3,2),
  (2021,12,'McManus',2,1,3,2),
  (2021,15,'McManus',4.5,4,1,1),
  (2022,9,'Mastrobattista',1,1,5,0),
  (2022,1,'Mastrobattista',3,2,2,2),
  (2022,10,'Mastrobattista',2.5,2,3,1),
  (2022,11,'Mastrobattista',2.5,2,3,1),
  (2022,5,'Mastrobattista',1.5,1,4,1),
  (2022,18,'Mastrobattista',1,1,5,0),
  (2022,13,'Mastrobattista',3.5,3,2,1),
  (2022,15,'Mastrobattista',0,0,6,0),
  (2022,2,'Simkovich',4.5,4,1,1),
  (2022,3,'Simkovich',3.5,3,2,1),
  (2022,4,'Simkovich',6,6,0,0),
  (2022,14,'Simkovich',2,1,3,2),
  (2022,19,'Simkovich',5,5,1,0),
  (2022,8,'Simkovich',5,5,1,0),
  (2022,16,'Simkovich',2.5,2,3,1),
  (2022,20,'Simkovich',4.5,4,1,1),
  (2023,4,'Brash',4,3,1,2),
  (2023,3,'Brash',2,2,4,0),
  (2023,13,'Brash',4,4,2,0),
  (2023,14,'Brash',5.5,5,0,1),
  (2023,2,'Brash',4,4,2,0),
  (2023,1,'Brash',3,2,2,2),
  (2023,21,'Brash',3,3,3,0),
  (2023,22,'Brash',4,4,2,0),
  (2023,11,'Bartiromo',2.5,2,3,1),
  (2023,5,'Bartiromo',2,1,3,2),
  (2023,10,'Bartiromo',4,4,2,0),
  (2023,16,'Bartiromo',0,0,6,0),
  (2023,15,'Bartiromo',2.5,2,3,1),
  (2023,23,'Bartiromo',3,3,3,0),
  (2023,9,'Bartiromo',4.5,4,1,1),
  (2023,24,'Bartiromo',0,0,6,0),
  (2024,11,'Roake',4.5,1,3,2),
  (2024,25,'Roake',4,1,4,1),
  (2024,9,'Roake',4.5,1,3,2),
  (2024,19,'Roake',2.5,0,6,0),
  (2024,4,'Pimento',6,5,1,0),
  (2024,5,'Pimento',1,0,6,0),
  (2024,21,'Pimento',1,0,6,0),
  (2024,26,'Pimento',6.5,5,0,1),
  (2024,3,'Arthur',8,5,0,1),
  (2024,13,'Arthur',7,4,1,1),
  (2024,27,'Arthur',4,1,4,1),
  (2024,1,'Arthur',3,0,5,1),
  (2024,10,'Bordino',9,4,0,2),
  (2024,14,'Bordino',9,4,0,2),
  (2024,2,'Bordino',8,3,1,2),
  (2024,23,'Bordino',10,6,0,0),
  (2025,5,'Fernandez',7.5,4,0,1),
  (2025,14,'Fernandez',5,1,3,2),
  (2025,4,'Fernandez',7.5,4,1,1),
  (2025,15,'Fernandez',6,2,1,2),
  (2025,13,'Cupples',7,2,2,2),
  (2025,10,'Cupples',6.5,2,2,1),
  (2025,9,'Cupples',5.5,1,4,1),
  (2025,28,'Cupples',7,3,2,0),
  (2025,11,'Rivera',4.5,2,2,1),
  (2025,19,'Rivera',5,3,3,0),
  (2025,3,'Rivera',4,2,4,0),
  (2025,23,'Rivera',3.5,1,3,1)
) v(y, n, team, pts, w, l, h);
insert into historic_results (trip_id, kind, golfer_id, opponent_id, team_name, outcome, label, details)
select pg_temp.t(y), case when fmt = 'singles' then 'match' else 'pairs_match' end, pg_temp.n(a), pg_temp.n(b), 'Team ' || ta, o,
  case when fmt = 'singles' then 'Sunday singles' else 'Saturday ' || case fmt when 'four_ball' then 'Four-Ball' when 'two_man_scramble' then '2-Man Scramble' when 'modified_alt_shot' then 'Modified Alt Shot' else '2v2' end end
    || ', holes ' || (seg * 6 - 5) || '-' || (seg * 6),
  jsonb_strip_nulls(jsonb_build_object('day', case when fmt = 'singles' then 'Sunday' else 'Saturday' end, 'segment', seg, 'format', fmt, 'opponent_team', 'Team ' || tb, 'group', grp,
    'partner_id', pg_temp.n(a2), 'opponent_partner_id', pg_temp.n(b2), 'holes_won', hw, 'holes_lost', hl))
from (values
  (2019,5,10,6,16,'Orlando','Fernandez','L',1,'pairs',null,null,null),
  (2019,5,10,6,16,'Orlando','Fernandez','L',2,'pairs',null,null,null),
  (2019,5,10,6,16,'Orlando','Fernandez','L',3,'pairs',null,null,null),
  (2019,8,13,3,14,'Orlando','Fernandez','W',1,'pairs',null,null,null),
  (2019,8,13,3,14,'Orlando','Fernandez','W',2,'pairs',null,null,null),
  (2019,8,13,3,14,'Orlando','Fernandez','L',3,'pairs',null,null,null),
  (2019,1,12,4,9,'Orlando','Fernandez','W',1,'pairs',null,null,null),
  (2019,1,12,4,9,'Orlando','Fernandez','H',2,'pairs',null,null,null),
  (2019,1,12,4,9,'Orlando','Fernandez','W',3,'pairs',null,null,null),
  (2019,7,11,2,15,'Orlando','Fernandez','W',1,'pairs',null,null,null),
  (2019,7,11,2,15,'Orlando','Fernandez','L',2,'pairs',null,null,null),
  (2019,7,11,2,15,'Orlando','Fernandez','W',3,'pairs',null,null,null),
  (2019,7,10,null,null,'Orlando','Fernandez','L',1,'singles',null,null,null),
  (2019,7,10,null,null,'Orlando','Fernandez','L',2,'singles',null,null,null),
  (2019,7,10,null,null,'Orlando','Fernandez','L',3,'singles',null,null,null),
  (2019,6,13,null,null,'Orlando','Fernandez','H',1,'singles',null,null,null),
  (2019,6,13,null,null,'Orlando','Fernandez','H',2,'singles',null,null,null),
  (2019,6,13,null,null,'Orlando','Fernandez','L',3,'singles',null,null,null),
  (2019,1,9,null,null,'Orlando','Fernandez','W',1,'singles',null,null,null),
  (2019,1,9,null,null,'Orlando','Fernandez','W',2,'singles',null,null,null),
  (2019,1,9,null,null,'Orlando','Fernandez','W',3,'singles',null,null,null),
  (2019,5,12,null,null,'Orlando','Fernandez','H',1,'singles',null,null,null),
  (2019,5,12,null,null,'Orlando','Fernandez','L',2,'singles',null,null,null),
  (2019,5,12,null,null,'Orlando','Fernandez','W',3,'singles',null,null,null),
  (2019,3,11,null,null,'Orlando','Fernandez','W',1,'singles',null,null,null),
  (2019,3,11,null,null,'Orlando','Fernandez','W',2,'singles',null,null,null),
  (2019,3,11,null,null,'Orlando','Fernandez','W',3,'singles',null,null,null),
  (2019,4,14,null,null,'Orlando','Fernandez','H',1,'singles',null,null,null),
  (2019,4,14,null,null,'Orlando','Fernandez','L',2,'singles',null,null,null),
  (2019,4,14,null,null,'Orlando','Fernandez','W',3,'singles',null,null,null),
  (2019,4,16,null,null,'Orlando','Fernandez','W',1,'singles',null,null,null),
  (2019,4,16,null,null,'Orlando','Fernandez','W',2,'singles',null,null,null),
  (2019,4,16,null,null,'Orlando','Fernandez','W',3,'singles',null,null,null),
  (2019,2,15,null,null,'Orlando','Fernandez','H',1,'singles',null,null,null),
  (2019,2,15,null,null,'Orlando','Fernandez','H',2,'singles',null,null,null),
  (2019,2,15,null,null,'Orlando','Fernandez','W',3,'singles',null,null,null),
  (2021,14,12,17,2,'Cupples','McManus','L',1,'pairs',null,null,null),
  (2021,14,12,17,2,'Cupples','McManus','W',2,'pairs',null,null,null),
  (2021,14,12,17,2,'Cupples','McManus','H',3,'pairs',null,null,null),
  (2021,10,5,13,15,'Cupples','McManus','L',1,'pairs',null,null,null),
  (2021,10,5,13,15,'Cupples','McManus','H',2,'pairs',null,null,null),
  (2021,10,5,13,15,'Cupples','McManus','W',3,'pairs',null,null,null),
  (2021,4,3,9,11,'Cupples','McManus','W',1,'pairs',null,null,null),
  (2021,4,3,9,11,'Cupples','McManus','L',2,'pairs',null,null,null),
  (2021,4,3,9,11,'Cupples','McManus','L',3,'pairs',null,null,null),
  (2021,4,12,null,null,'Cupples','McManus','W',1,'singles',null,null,null),
  (2021,4,12,null,null,'Cupples','McManus','H',2,'singles',null,null,null),
  (2021,4,12,null,null,'Cupples','McManus','W',3,'singles',null,null,null),
  (2021,9,15,null,null,'Cupples','McManus','L',1,'singles',null,null,null),
  (2021,9,15,null,null,'Cupples','McManus','L',2,'singles',null,null,null),
  (2021,9,15,null,null,'Cupples','McManus','L',3,'singles',null,null,null),
  (2021,14,5,null,null,'Cupples','McManus','W',1,'singles',null,null,null),
  (2021,14,5,null,null,'Cupples','McManus','H',2,'singles',null,null,null),
  (2021,14,5,null,null,'Cupples','McManus','W',3,'singles',null,null,null),
  (2021,17,2,null,null,'Cupples','McManus','L',1,'singles',null,null,null),
  (2021,17,2,null,null,'Cupples','McManus','W',2,'singles',null,null,null),
  (2021,17,2,null,null,'Cupples','McManus','L',3,'singles',null,null,null),
  (2021,10,3,null,null,'Cupples','McManus','L',1,'singles',null,null,null),
  (2021,10,3,null,null,'Cupples','McManus','L',2,'singles',null,null,null),
  (2021,10,3,null,null,'Cupples','McManus','H',3,'singles',null,null,null),
  (2021,13,11,null,null,'Cupples','McManus','W',1,'singles',null,null,null),
  (2021,13,11,null,null,'Cupples','McManus','W',2,'singles',null,null,null),
  (2021,13,11,null,null,'Cupples','McManus','W',3,'singles',null,null,null),
  (2022,15,19,9,8,'Mastrobattista','Simkovich','L',1,'pairs',null,null,null),
  (2022,15,19,9,8,'Mastrobattista','Simkovich','L',2,'pairs',null,null,null),
  (2022,15,19,9,8,'Mastrobattista','Simkovich','L',3,'pairs',null,null,null),
  (2022,11,3,5,16,'Mastrobattista','Simkovich','L',1,'pairs',null,null,null),
  (2022,11,3,5,16,'Mastrobattista','Simkovich','W',2,'pairs',null,null,null),
  (2022,11,3,5,16,'Mastrobattista','Simkovich','H',3,'pairs',null,null,null),
  (2022,13,14,1,20,'Mastrobattista','Simkovich','L',1,'pairs',null,null,null),
  (2022,13,14,1,20,'Mastrobattista','Simkovich','W',2,'pairs',null,null,null),
  (2022,13,14,1,20,'Mastrobattista','Simkovich','H',3,'pairs',null,null,null),
  (2022,10,4,18,2,'Mastrobattista','Simkovich','L',1,'pairs',null,null,null),
  (2022,10,4,18,2,'Mastrobattista','Simkovich','L',2,'pairs',null,null,null),
  (2022,10,4,18,2,'Mastrobattista','Simkovich','L',3,'pairs',null,null,null),
  (2022,9,19,null,null,'Mastrobattista','Simkovich','L',1,'singles',null,null,null),
  (2022,9,19,null,null,'Mastrobattista','Simkovich','L',2,'singles',null,null,null),
  (2022,9,19,null,null,'Mastrobattista','Simkovich','W',3,'singles',null,null,null),
  (2022,1,2,null,null,'Mastrobattista','Simkovich','W',1,'singles',null,null,null),
  (2022,1,2,null,null,'Mastrobattista','Simkovich','L',2,'singles',null,null,null),
  (2022,1,2,null,null,'Mastrobattista','Simkovich','H',3,'singles',null,null,null),
  (2022,10,14,null,null,'Mastrobattista','Simkovich','H',1,'singles',null,null,null),
  (2022,10,14,null,null,'Mastrobattista','Simkovich','W',2,'singles',null,null,null),
  (2022,10,14,null,null,'Mastrobattista','Simkovich','W',3,'singles',null,null,null),
  (2022,11,3,null,null,'Mastrobattista','Simkovich','L',1,'singles',null,null,null),
  (2022,11,3,null,null,'Mastrobattista','Simkovich','W',2,'singles',null,null,null),
  (2022,11,3,null,null,'Mastrobattista','Simkovich','L',3,'singles',null,null,null),
  (2022,5,4,null,null,'Mastrobattista','Simkovich','L',1,'singles',null,null,null),
  (2022,5,4,null,null,'Mastrobattista','Simkovich','L',2,'singles',null,null,null),
  (2022,5,4,null,null,'Mastrobattista','Simkovich','L',3,'singles',null,null,null),
  (2022,18,8,null,null,'Mastrobattista','Simkovich','W',1,'singles',null,null,null),
  (2022,18,8,null,null,'Mastrobattista','Simkovich','L',2,'singles',null,null,null),
  (2022,18,8,null,null,'Mastrobattista','Simkovich','L',3,'singles',null,null,null),
  (2022,13,16,null,null,'Mastrobattista','Simkovich','L',1,'singles',null,null,null),
  (2022,13,16,null,null,'Mastrobattista','Simkovich','W',2,'singles',null,null,null),
  (2022,13,16,null,null,'Mastrobattista','Simkovich','W',3,'singles',null,null,null),
  (2022,15,20,null,null,'Mastrobattista','Simkovich','L',1,'singles',null,null,null),
  (2022,15,20,null,null,'Mastrobattista','Simkovich','L',2,'singles',null,null,null),
  (2022,15,20,null,null,'Mastrobattista','Simkovich','L',3,'singles',null,null,null),
  (2023,4,5,1,15,'Brash','Bartiromo','W',1,'pairs',null,null,null),
  (2023,4,5,1,15,'Brash','Bartiromo','H',2,'pairs',null,null,null),
  (2023,4,5,1,15,'Brash','Bartiromo','W',3,'pairs',null,null,null),
  (2023,3,11,2,9,'Brash','Bartiromo','W',1,'pairs',null,null,null),
  (2023,3,11,2,9,'Brash','Bartiromo','L',2,'pairs',null,null,null),
  (2023,3,11,2,9,'Brash','Bartiromo','L',3,'pairs',null,null,null),
  (2023,21,10,13,23,'Brash','Bartiromo','L',1,'pairs',null,null,null),
  (2023,21,10,13,23,'Brash','Bartiromo','L',2,'pairs',null,null,null),
  (2023,21,10,13,23,'Brash','Bartiromo','W',3,'pairs',null,null,null),
  (2023,14,16,22,24,'Brash','Bartiromo','W',1,'pairs',null,null,null),
  (2023,14,16,22,24,'Brash','Bartiromo','W',2,'pairs',null,null,null),
  (2023,14,16,22,24,'Brash','Bartiromo','W',3,'pairs',null,null,null),
  (2023,14,11,null,null,'Brash','Bartiromo','H',1,'singles',null,null,null),
  (2023,14,11,null,null,'Brash','Bartiromo','W',2,'singles',null,null,null),
  (2023,14,11,null,null,'Brash','Bartiromo','W',3,'singles',null,null,null),
  (2023,22,15,null,null,'Brash','Bartiromo','W',1,'singles',null,null,null),
  (2023,22,15,null,null,'Brash','Bartiromo','L',2,'singles',null,null,null),
  (2023,22,15,null,null,'Brash','Bartiromo','L',3,'singles',null,null,null),
  (2023,3,10,null,null,'Brash','Bartiromo','W',1,'singles',null,null,null),
  (2023,3,10,null,null,'Brash','Bartiromo','L',2,'singles',null,null,null),
  (2023,3,10,null,null,'Brash','Bartiromo','L',3,'singles',null,null,null),
  (2023,13,16,null,null,'Brash','Bartiromo','W',1,'singles',null,null,null),
  (2023,13,16,null,null,'Brash','Bartiromo','W',2,'singles',null,null,null),
  (2023,13,16,null,null,'Brash','Bartiromo','W',3,'singles',null,null,null),
  (2023,1,9,null,null,'Brash','Bartiromo','L',1,'singles',null,null,null),
  (2023,1,9,null,null,'Brash','Bartiromo','H',2,'singles',null,null,null),
  (2023,1,9,null,null,'Brash','Bartiromo','L',3,'singles',null,null,null),
  (2023,21,23,null,null,'Brash','Bartiromo','L',1,'singles',null,null,null),
  (2023,21,23,null,null,'Brash','Bartiromo','W',2,'singles',null,null,null),
  (2023,21,23,null,null,'Brash','Bartiromo','W',3,'singles',null,null,null),
  (2023,2,24,null,null,'Brash','Bartiromo','W',1,'singles',null,null,null),
  (2023,2,24,null,null,'Brash','Bartiromo','W',2,'singles',null,null,null),
  (2023,2,24,null,null,'Brash','Bartiromo','W',3,'singles',null,null,null),
  (2023,4,5,null,null,'Brash','Bartiromo','L',1,'singles',null,null,null),
  (2023,4,5,null,null,'Brash','Bartiromo','W',2,'singles',null,null,null),
  (2023,4,5,null,null,'Brash','Bartiromo','H',3,'singles',null,null,null),
  (2024,11,14,9,2,'Roake','Bordino','H',1,'four_ball','Match 1',2,2),
  (2024,11,14,9,2,'Roake','Bordino','L',2,'two_man_scramble','Match 1',0,2),
  (2024,11,14,9,2,'Roake','Bordino','L',3,'modified_alt_shot','Match 1',2,3),
  (2024,5,10,21,23,'Pimento','Bordino','L',1,'four_ball','Match 2',0,4),
  (2024,5,10,21,23,'Pimento','Bordino','L',2,'two_man_scramble','Match 2',1,2),
  (2024,5,10,21,23,'Pimento','Bordino','L',3,'modified_alt_shot','Match 2',0,6),
  (2024,27,4,1,26,'Arthur','Pimento','L',1,'four_ball','Match 3',1,2),
  (2024,27,4,1,26,'Arthur','Pimento','L',2,'two_man_scramble','Match 3',0,5),
  (2024,27,4,1,26,'Arthur','Pimento','L',3,'modified_alt_shot','Match 3',1,3),
  (2024,3,25,13,19,'Arthur','Roake','W',1,'four_ball','Match 4',4,1),
  (2024,3,25,13,19,'Arthur','Roake','W',2,'two_man_scramble','Match 4',4,0),
  (2024,3,25,13,19,'Arthur','Roake','W',3,'modified_alt_shot','Match 4',5,0),
  (2024,2,25,null,null,'Bordino','Roake','L',1,'singles','Match 1',1,3),
  (2024,1,26,null,null,'Arthur','Pimento','L',1,'singles','Match 1',1,4),
  (2024,2,26,null,null,'Bordino','Pimento','H',2,'singles','Match 1',2,2),
  (2024,1,25,null,null,'Arthur','Roake','H',2,'singles','Match 1',2,2),
  (2024,2,1,null,null,'Bordino','Arthur','W',3,'singles','Match 1',3,2),
  (2024,26,25,null,null,'Pimento','Roake','W',3,'singles','Match 1',1,0),
  (2024,23,9,null,null,'Bordino','Roake','W',1,'singles','Match 2',3,1),
  (2024,13,21,null,null,'Arthur','Pimento','W',1,'singles','Match 2',4,1),
  (2024,23,21,null,null,'Bordino','Pimento','W',2,'singles','Match 2',1,0),
  (2024,13,9,null,null,'Arthur','Roake','H',2,'singles','Match 2',3,3),
  (2024,23,13,null,null,'Bordino','Arthur','W',3,'singles','Match 2',5,0),
  (2024,21,9,null,null,'Pimento','Roake','L',3,'singles','Match 2',2,3),
  (2024,14,19,null,null,'Bordino','Roake','W',1,'singles','Match 3',5,1),
  (2024,27,4,null,null,'Arthur','Pimento','L',1,'singles','Match 3',0,4),
  (2024,14,4,null,null,'Bordino','Pimento','W',2,'singles','Match 3',2,1),
  (2024,27,19,null,null,'Arthur','Roake','W',2,'singles','Match 3',3,1),
  (2024,14,27,null,null,'Bordino','Arthur','H',3,'singles','Match 3',3,3),
  (2024,4,19,null,null,'Pimento','Roake','W',3,'singles','Match 3',4,2),
  (2024,10,11,null,null,'Bordino','Roake','H',1,'singles','Match 4',2,2),
  (2024,3,5,null,null,'Arthur','Pimento','W',1,'singles','Match 4',5,0),
  (2024,10,5,null,null,'Bordino','Pimento','W',2,'singles','Match 4',4,1),
  (2024,3,11,null,null,'Arthur','Roake','W',2,'singles','Match 4',3,1),
  (2024,10,3,null,null,'Bordino','Arthur','H',3,'singles','Match 4',3,3),
  (2024,5,11,null,null,'Pimento','Roake','L',3,'singles','Match 4',1,5),
  (2025,10,15,13,14,'Cupples','Fernandez','H',1,'pairs','Match 1',1,1),
  (2025,10,15,13,14,'Cupples','Fernandez','L',2,'pairs','Match 1',1,3),
  (2025,10,15,13,14,'Cupples','Fernandez','W',3,'pairs','Match 1',3,2),
  (2025,28,19,9,3,'Cupples','Rivera','L',1,'pairs','Match 2',1,2),
  (2025,28,19,9,3,'Cupples','Rivera','W',2,'pairs','Match 2',5,1),
  (2025,28,19,9,3,'Cupples','Rivera','L',3,'pairs','Match 2',1,4),
  (2025,4,11,5,23,'Fernandez','Rivera','H',1,'pairs','Match 3',2,2),
  (2025,4,11,5,23,'Fernandez','Rivera','W',2,'pairs','Match 3',3,1),
  (2025,4,11,5,23,'Fernandez','Rivera','W',3,'pairs','Match 3',4,2),
  (2025,4,3,null,null,'Fernandez','Rivera','W',1,'singles','Match 1',3,2),
  (2025,4,10,null,null,'Fernandez','Cupples','W',2,'singles','Match 1',3,2),
  (2025,28,3,null,null,'Cupples','Rivera','W',2,'singles','Match 1',2,1),
  (2025,4,28,null,null,'Fernandez','Cupples','L',3,'singles','Match 1',0,3),
  (2025,10,3,null,null,'Cupples','Rivera','W',3,'singles','Match 1',3,1),
  (2025,14,11,null,null,'Fernandez','Rivera','L',1,'singles','Match 2',2,4),
  (2025,13,23,null,null,'Cupples','Rivera','W',1,'singles','Match 2',4,2),
  (2025,14,23,null,null,'Fernandez','Rivera','L',2,'singles','Match 2',2,3),
  (2025,13,11,null,null,'Cupples','Rivera','L',2,'singles','Match 2',1,3),
  (2025,14,13,null,null,'Fernandez','Cupples','H',3,'singles','Match 2',3,3),
  (2025,15,19,null,null,'Fernandez','Rivera','W',1,'singles','Match 3',3,2),
  (2025,5,9,null,null,'Fernandez','Cupples','W',1,'singles','Match 3',6,0),
  (2025,15,9,null,null,'Fernandez','Cupples','H',2,'singles','Match 3',1,1),
  (2025,5,19,null,null,'Fernandez','Rivera','W',2,'singles','Match 3',3,2),
  (2025,9,19,null,null,'Cupples','Rivera','L',3,'singles','Match 3',2,3)
) v(y, a, b, a2, b2, ta, tb, o, seg, fmt, grp, hw, hl);
insert into awards (golfer_id, year, kind) values (pg_temp.g('Joe Orlando'), 2016, 'champion') on conflict do nothing;
insert into awards (golfer_id, year, kind) values (pg_temp.g('Dave Pinto'), 2016, 'champion') on conflict do nothing;
insert into awards (golfer_id, year, kind) values (pg_temp.g('Steve Fernandez'), 2021, 'co_mvp') on conflict do nothing;
do $$ begin
  if exists (select 1 from historic_results h join trips t on t.id = h.trip_id
             where t.year between 2017 and 2025 and h.kind in ('player_weekend', 'match', 'pairs_match')
               and (h.golfer_id is null or (h.kind <> 'player_weekend' and h.opponent_id is null))) then
    raise exception 'a golfer name did not match';
  end if;
end $$;
commit;
