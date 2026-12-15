-- 2027 course data from Tim's scorecards (Ocean Pines card, River Run on TheGrint,
-- Bear Trap Dunes card). Safe to re-run: upserts by (course_id, name).
-- Handicap = men's handicap. Rating/slope = men's where the card gives them.

-- Friday: Ocean Pines Golf Club (par 72), 2024 club scorecard. Tee colors from its
-- "Recommended Tee" key: Professional = Black, Championship = Blue, Middle = Green,
-- Member = Orange, Forward = Charcoal. Replaces Black/Blue/White/Gold/Red from an older card.
delete from tees
where course_id = (select id from courses where name = 'Ocean Pines Golf Club')
  and name in ('White', 'Gold', 'Red')
  and id not in (select tee_id from rounds where tee_id is not null
                 union select tee_id from groups where tee_id is not null);

with c as (select id from courses where name = 'Ocean Pines Golf Club'),
p as (select array[4,4,4,5,3,4,3,5,4, 4,4,5,3,4,4,3,5,4] par,
             array[15,7,11,1,17,9,13,5,3, 2,14,8,18,12,10,16,6,4] hcp)
insert into tees (course_id, name, par, yardage, handicap, rating, slope)
select c.id, v.name, p.par, v.yds, p.hcp, v.rating, v.slope
from c, p, (values
  ('Black',    array[410,411,378,645,196,433,203,497,467, 420,406,495,175,383,417,205,518,415], 74.9, 136),
  ('Blue',     array[372,395,365,579,184,385,188,482,410, 400,370,480,168,368,400,185,503,398], 72.6, 130),
  ('Green',    array[350,379,345,513,153,370,144,470,385, 378,352,460,159,338,380,143,485,375], 70.1, 129),
  ('Orange',   array[315,355,314,493,116,330,102,430,363, 335,332,458,126,288,358,123,456,350], 67.4, 119),
  ('Charcoal', array[247,297,267,430,100,294,96,380,323,  305,253,382,100,244,288,98,403,305],  64.1, 111)
) v(name, yds, rating, slope)
on conflict (course_id, name) do update
  set par = excluded.par, yardage = excluded.yardage, handicap = excluded.handicap,
      rating = excluded.rating, slope = excluded.slope;

-- Saturday: River Run Golf Club (par 71)
with c as (select id from courses where name = 'River Run Golf Club'),
p as (select array[4,3,5,3,5,4,4,3,4, 4,4,4,4,3,5,3,5,4] par,
             array[16,18,6,14,4,10,8,12,2, 13,9,5,7,17,1,15,3,11] hcp)
insert into tees (course_id, name, par, yardage, handicap, rating, slope)
select c.id, v.name, p.par, v.yds, p.hcp, v.rating, v.slope
from c, p, (values
  ('Black', array[338,187,558,222,554,385,384,169,434, 367,418,396,369,207,614,165,527,411], 73.2, 137),
  ('Blue',  array[328,177,535,174,542,375,375,164,415, 354,387,386,345,188,572,140,501,395], 70.9, 133),
  ('White', array[314,165,520,159,527,362,359,153,391, 343,384,370,335,180,545,130,480,379], 69.9, 128),
  ('Gold',  array[254,133,431,134,498,306,284,124,312, 312,333,300,280,108,498,112,430,302], 65.7, 119)
) v(name, yds, rating, slope)
on conflict (course_id, name) do update
  set par = excluded.par, yardage = excluded.yardage, handicap = excluded.handicap,
      rating = excluded.rating, slope = excluded.slope;

-- Sunday: Bear Trap Dunes, three nines (par 36 each). The 18 is built in Admin > Rounds.
with c as (select id from courses where name = 'Bear Trap Dunes')
insert into course_nines (course_id, name, sort, par, handicap, handicap_with, yardages)
select c.id, v.name, v.sort, v.par, v.hcp, v.hcp_with, v.yds
from c, (values
  ('Grizzly', 1, array[4,5,4,3,4,4,4,3,5], array[9,5,13,17,1,11,3,15,7], '{}'::jsonb,
   '{"Championship":[434,541,350,163,425,387,423,184,534],"Back":[393,521,330,154,401,360,397,172,511],"Club":[360,477,297,134,356,325,357,158,481],"Forward":[328,432,276,108,336,275,316,130,413]}'::jsonb),
  ('Kodiak', 2, array[4,4,5,3,4,4,5,3,4], array[14,6,2,18,12,10,4,16,8], '{}'::jsonb,
   '{"Championship":[363,410,541,153,382,365,550,202,427],"Back":[345,385,512,133,369,340,522,175,406],"Club":[313,349,474,115,325,304,483,142,367],"Forward":[286,317,440,95,296,281,461,108,310]}'::jsonb),
  ('Black Bear', 3, array[4,4,3,5,4,5,3,4,4], null::int[],
   '{"Grizzly":[14,8,16,4,12,2,18,6,10],"Kodiak":[13,7,15,3,11,1,17,5,9]}'::jsonb,
   '{"Championship":[358,441,200,508,363,557,175,434,424],"Back":[315,405,190,482,328,516,159,413,382],"Club":[288,371,152,458,302,496,126,340,343],"Forward":[241,311,129,400,271,424,114,296,294]}'::jsonb)
) v(name, sort, par, hcp, hcp_with, yds)
on conflict (course_id, name) do update
  set sort = excluded.sort, par = excluded.par, handicap = excluded.handicap,
      handicap_with = excluded.handicap_with, yardages = excluded.yardages;

-- Bear Trap is played from the standard nine tee sets; drop the old 18-hole placeholder.
delete from tees
where course_id = (select id from courses where name = 'Bear Trap Dunes') and name = 'Blended'
  and id not in (select tee_id from rounds where tee_id is not null
                 union select tee_id from groups where tee_id is not null);
