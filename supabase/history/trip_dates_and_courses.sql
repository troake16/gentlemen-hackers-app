-- Dates, courses and stories for past trips (Tim, 2026-12-22). Safe to run again.
-- Courses are historic_results rows of kind 'course': value = playing order, label = weekday,
-- details = {course, date}. The trip results page lists them under "Where We Played".
begin;

update trips t set start_date = v.s, end_date = v.e
from (values
  (2015, date '2015-04-18', date '2015-04-19'),
  (2016, date '2016-04-16', date '2016-04-17'),
  (2017, date '2017-04-29', date '2017-04-30'),
  (2018, date '2018-04-21', date '2018-04-22'),
  (2019, date '2019-04-13', date '2019-04-14'),
  (2021, date '2021-04-17', date '2021-04-18'),
  (2022, date '2022-04-23', date '2022-04-24'),
  (2023, date '2023-04-22', date '2023-04-23'),
  (2024, date '2024-04-12', date '2024-04-14'),
  (2025, date '2025-04-04', date '2025-04-06'),
  (2026, date '2026-04-24', date '2026-04-26')
) v(year, s, e)
where t.year = v.year and not t.is_practice;

insert into historic_results (trip_id, kind, value, label, details)
select t.id, 'course', v.day, trim(to_char(v.played, 'Day')), jsonb_build_object('course', v.course, 'date', v.played)
from (values
  (1, date '2015-04-18', 'Bay Club - East'), -- 36 holes on Saturday
  (2, date '2015-04-18', 'Bay Club - West'),
  (3, date '2015-04-19', 'Deer Run Golf Club'),
  (1, date '2016-04-16', 'Bay Club - West'),
  (2, date '2016-04-17', 'Bear Trap Dunes'),
  (1, date '2017-04-29', 'Bay Club - East'),
  (2, date '2017-04-30', 'Bear Trap Dunes'),
  (1, date '2018-04-21', 'Bay Club - East'),
  (2, date '2018-04-22', 'Bear Trap Dunes'),
  (1, date '2019-04-13', 'Ocean Pines Golf Club'),
  (2, date '2019-04-14', 'Bear Trap Dunes'),
  (1, date '2021-04-17', 'Ocean Pines Golf Club'),
  (2, date '2021-04-18', 'Bear Trap Dunes'),
  (1, date '2022-04-23', 'Ocean City Golf Club - Newport Bay'),
  (2, date '2022-04-24', 'Bear Trap Dunes'),
  (1, date '2023-04-22', 'River Run Golf Club'),
  (2, date '2023-04-23', 'Bear Trap Dunes'),
  (1, date '2024-04-12', 'GlenRiddle Golf Club - War Admiral'),
  (2, date '2024-04-13', 'Eagle''s Landing Golf Course'),
  (3, date '2024-04-14', 'Bear Trap Dunes'),
  (1, date '2025-04-04', 'Arrowhead Country Club'),
  (2, date '2025-04-05', 'Tidewater Golf Club'),
  (3, date '2025-04-06', 'Myrtle Beach National - Kings North'),
  (1, date '2026-04-24', 'Ocean City Golf Club - Newport Bay'),
  (2, date '2026-04-25', 'GlenRiddle Golf Club - Man O''War'),
  (3, date '2026-04-26', 'Bear Trap Dunes')
) v(day, played, course)
join trips t on t.year = extract(year from v.played) and not t.is_practice
where not exists (select 1 from historic_results h where h.trip_id = t.id and h.kind = 'course' and h.value = v.day);

-- Stories go first in the notes, as their own paragraph.
update trips t set notes = concat_ws(E'\n\n', v.story, t.notes)
from (values
  (2016, 'The first year we played Bear Trap Dunes.'),
  (2021, 'After Saturday''s round, Tim Roake got struck by a golf ball behind the 18th green and broke his hand. He still played on Sunday and parred the first hole.'),
  (2024, 'The first year of the 4-team format and the Friday Scramble.'),
  (2025, 'The Myrtle Beach year. CJ Bordino had to go to the emergency room with an allergic reaction after Thursday''s practice round, but he bounced back and played on Friday.')
) v(year, story)
where t.year = v.year and not t.is_practice and position(v.story in coalesce(t.notes, '')) = 0;

-- The courses in this note now have their own section.
update trips set notes = '11th annual trip.' where year = 2026 and not is_practice and notes like '11th annual trip. R1 %';

commit;
