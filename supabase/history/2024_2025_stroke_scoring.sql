-- Run once, after 2025_sunday_and_2026.sql. Applied to production 2026-12-16.
-- Tim: 2024 and 2025 were played as stroke play, so score them as they were at the time.
-- Saturday: the lower pair score over each 6 holes wins that point. Sunday: within each foursome, a lower
-- 18-hole score beats a higher one (2025 Sunday was already loaded this way). 2024 now matches the
-- original app totals exactly. Old rows are kept, renamed to kind '*_v2'.
begin;
create function pg_temp.g(n text) returns uuid language sql stable as $$ select id from golfers where first_name || ' ' || last_name = n $$;
create function pg_temp.t(y int) returns uuid language sql stable as $$ select id from trips where year = y $$;
-- Retire the hole-by-hole conversions (kept, renamed): 2024 Sat + Sun + player totals, 2025 Sat + player totals.
update historic_results set kind = kind || '_v2' where trip_id = pg_temp.t(2024) and kind in ('match', 'pairs_match', 'player_weekend');
update historic_results set kind = kind || '_v2' where trip_id = pg_temp.t(2025) and kind in ('pairs_match', 'player_weekend');
insert into historic_results (trip_id, kind, golfer_id, opponent_id, team_name, outcome, label, details)
select pg_temp.t(y), case when fmt = 'stroke_18' then 'match' else 'pairs_match' end, pg_temp.g(a), pg_temp.g(b), ta, o, lbl,
  jsonb_strip_nulls(jsonb_build_object('day', case when fmt = 'stroke_18' then 'Sunday' else 'Saturday' end, 'segment', seg, 'format', fmt, 'opponent_team', tb, 'group', grp,
    'partner_id', pg_temp.g(a2), 'opponent_partner_id', pg_temp.g(b2), 'strokes', sa, 'opponent_strokes', sb))
from (values
  (2024,'Tim Roake','Nick Simkovich','Jerry Cupples','Joe Orlando','Team Roake','Team Bordino','H',1,'four_ball','Match 1','Saturday Four-Ball, holes 1-6, 6-hole strokes',7,7),
  (2024,'Tim Roake','Nick Simkovich','Jerry Cupples','Joe Orlando','Team Roake','Team Bordino','L',2,'two_man_scramble','Match 1','Saturday 2-Man Scramble, holes 7-12, 6-hole strokes',4,1),
  (2024,'Tim Roake','Nick Simkovich','Jerry Cupples','Joe Orlando','Team Roake','Team Bordino','W',3,'modified_alt_shot','Match 1','Saturday Alt Shot, holes 13-18, 6-hole strokes',11,12),
  (2024,'Jerry Bartiromo','CJ Bordino','Buster Nichols','Jamie Rivera','Team Pimento','Team Bordino','L',1,'four_ball','Match 2','Saturday Four-Ball, holes 1-6, 6-hole strokes',6,0),
  (2024,'Jerry Bartiromo','CJ Bordino','Buster Nichols','Jamie Rivera','Team Pimento','Team Bordino','L',2,'two_man_scramble','Match 2','Saturday 2-Man Scramble, holes 7-12, 6-hole strokes',5,2),
  (2024,'Jerry Bartiromo','CJ Bordino','Buster Nichols','Jamie Rivera','Team Pimento','Team Bordino','L',3,'modified_alt_shot','Match 2','Saturday Alt Shot, holes 13-18, 6-hole strokes',12,4),
  (2024,'Chris Shore','Scott Brash','Pat McManus','Matt Nichay','Team Arthur','Team Pimento','H',1,'four_ball','Match 3','Saturday Four-Ball, holes 1-6, 6-hole strokes',6,6),
  (2024,'Chris Shore','Scott Brash','Pat McManus','Matt Nichay','Team Arthur','Team Pimento','L',2,'two_man_scramble','Match 3','Saturday 2-Man Scramble, holes 7-12, 6-hole strokes',7,2),
  (2024,'Chris Shore','Scott Brash','Pat McManus','Matt Nichay','Team Arthur','Team Pimento','L',3,'modified_alt_shot','Match 3','Saturday Alt Shot, holes 13-18, 6-hole strokes',10,7),
  (2024,'Pete Arthur','Brian Martin','Joseph Mastrobattista','George Martin','Team Arthur','Team Roake','W',1,'four_ball','Match 4','Saturday Four-Ball, holes 1-6, 6-hole strokes',8,13),
  (2024,'Pete Arthur','Brian Martin','Joseph Mastrobattista','George Martin','Team Arthur','Team Roake','W',2,'two_man_scramble','Match 4','Saturday 2-Man Scramble, holes 7-12, 6-hole strokes',-1,7),
  (2024,'Pete Arthur','Brian Martin','Joseph Mastrobattista','George Martin','Team Arthur','Team Roake','W',3,'modified_alt_shot','Match 4','Saturday Alt Shot, holes 13-18, 6-hole strokes',5,11),
  (2024,'Brian Martin','Pat McManus',null,null,'Team Roake','Team Arthur','W',0,'stroke_18','Match 1','Sunday singles, 18-hole strokes',44,49),
  (2024,'Brian Martin','Matt Nichay',null,null,'Team Roake','Team Pimento','L',0,'stroke_18','Match 1','Sunday singles, 18-hole strokes',44,39),
  (2024,'Brian Martin','Joe Orlando',null,null,'Team Roake','Team Bordino','L',0,'stroke_18','Match 1','Sunday singles, 18-hole strokes',44,42),
  (2024,'Pat McManus','Matt Nichay',null,null,'Team Arthur','Team Pimento','L',0,'stroke_18','Match 1','Sunday singles, 18-hole strokes',49,39),
  (2024,'Pat McManus','Joe Orlando',null,null,'Team Arthur','Team Bordino','L',0,'stroke_18','Match 1','Sunday singles, 18-hole strokes',49,42),
  (2024,'Matt Nichay','Joe Orlando',null,null,'Team Pimento','Team Bordino','W',0,'stroke_18','Match 1','Sunday singles, 18-hole strokes',39,42),
  (2024,'Jerry Cupples','Joseph Mastrobattista',null,null,'Team Roake','Team Arthur','W',0,'stroke_18','Match 2','Sunday singles, 18-hole strokes',31,32),
  (2024,'Jerry Cupples','Buster Nichols',null,null,'Team Roake','Team Pimento','W',0,'stroke_18','Match 2','Sunday singles, 18-hole strokes',31,34),
  (2024,'Jerry Cupples','Jamie Rivera',null,null,'Team Roake','Team Bordino','L',0,'stroke_18','Match 2','Sunday singles, 18-hole strokes',31,26),
  (2024,'Joseph Mastrobattista','Buster Nichols',null,null,'Team Arthur','Team Pimento','W',0,'stroke_18','Match 2','Sunday singles, 18-hole strokes',32,34),
  (2024,'Joseph Mastrobattista','Jamie Rivera',null,null,'Team Arthur','Team Bordino','L',0,'stroke_18','Match 2','Sunday singles, 18-hole strokes',32,26),
  (2024,'Buster Nichols','Jamie Rivera',null,null,'Team Pimento','Team Bordino','L',0,'stroke_18','Match 2','Sunday singles, 18-hole strokes',34,26),
  (2024,'George Martin','Chris Shore',null,null,'Team Roake','Team Arthur','L',0,'stroke_18','Match 3','Sunday singles, 18-hole strokes',44,31),
  (2024,'George Martin','Scott Brash',null,null,'Team Roake','Team Pimento','L',0,'stroke_18','Match 3','Sunday singles, 18-hole strokes',44,14),
  (2024,'George Martin','Nick Simkovich',null,null,'Team Roake','Team Bordino','L',0,'stroke_18','Match 3','Sunday singles, 18-hole strokes',44,15),
  (2024,'Chris Shore','Scott Brash',null,null,'Team Arthur','Team Pimento','L',0,'stroke_18','Match 3','Sunday singles, 18-hole strokes',31,14),
  (2024,'Chris Shore','Nick Simkovich',null,null,'Team Arthur','Team Bordino','L',0,'stroke_18','Match 3','Sunday singles, 18-hole strokes',31,15),
  (2024,'Scott Brash','Nick Simkovich',null,null,'Team Pimento','Team Bordino','W',0,'stroke_18','Match 3','Sunday singles, 18-hole strokes',14,15),
  (2024,'Tim Roake','Pete Arthur',null,null,'Team Roake','Team Arthur','L',0,'stroke_18','Match 4','Sunday singles, 18-hole strokes',16,13),
  (2024,'Tim Roake','Jerry Bartiromo',null,null,'Team Roake','Team Pimento','W',0,'stroke_18','Match 4','Sunday singles, 18-hole strokes',16,35),
  (2024,'Tim Roake','CJ Bordino',null,null,'Team Roake','Team Bordino','W',0,'stroke_18','Match 4','Sunday singles, 18-hole strokes',16,19),
  (2024,'Pete Arthur','Jerry Bartiromo',null,null,'Team Arthur','Team Pimento','W',0,'stroke_18','Match 4','Sunday singles, 18-hole strokes',13,35),
  (2024,'Pete Arthur','CJ Bordino',null,null,'Team Arthur','Team Bordino','W',0,'stroke_18','Match 4','Sunday singles, 18-hole strokes',13,19),
  (2024,'Jerry Bartiromo','CJ Bordino',null,null,'Team Pimento','Team Bordino','L',0,'stroke_18','Match 4','Sunday singles, 18-hole strokes',35,19),
  (2025,'CJ Bordino','Steve Fernandez','Joseph Mastrobattista','Nick Simkovich','Team Cupples','Team Fernandez','H',1,'pairs','Match 1','Saturday 2v2, holes 1-6, 6-hole strokes',3,3),
  (2025,'CJ Bordino','Steve Fernandez','Joseph Mastrobattista','Nick Simkovich','Team Cupples','Team Fernandez','L',2,'pairs','Match 1','Saturday 2v2, holes 7-12, 6-hole strokes',9,5),
  (2025,'CJ Bordino','Steve Fernandez','Joseph Mastrobattista','Nick Simkovich','Team Cupples','Team Fernandez','W',3,'pairs','Match 1','Saturday 2v2, holes 13-18, 6-hole strokes',9,11),
  (2025,'Matt Bordino','George Martin','Jerry Cupples','Pete Arthur','Team Cupples','Team Rivera','L',1,'pairs','Match 2','Saturday 2v2, holes 1-6, 6-hole strokes',3,0),
  (2025,'Matt Bordino','George Martin','Jerry Cupples','Pete Arthur','Team Cupples','Team Rivera','W',2,'pairs','Match 2','Saturday 2v2, holes 7-12, 6-hole strokes',8,14),
  (2025,'Matt Bordino','George Martin','Jerry Cupples','Pete Arthur','Team Cupples','Team Rivera','L',3,'pairs','Match 2','Saturday 2v2, holes 13-18, 6-hole strokes',16,10),
  (2025,'Scott Brash','Tim Roake','Jerry Bartiromo','Jamie Rivera','Team Fernandez','Team Rivera','W',1,'pairs','Match 3','Saturday 2v2, holes 1-6, 6-hole strokes',1,2),
  (2025,'Scott Brash','Tim Roake','Jerry Bartiromo','Jamie Rivera','Team Fernandez','Team Rivera','W',2,'pairs','Match 3','Saturday 2v2, holes 7-12, 6-hole strokes',3,5),
  (2025,'Scott Brash','Tim Roake','Jerry Bartiromo','Jamie Rivera','Team Fernandez','Team Rivera','W',3,'pairs','Match 3','Saturday 2v2, holes 13-18, 6-hole strokes',8,9)
) v(y, a, b, a2, b2, ta, tb, o, seg, fmt, grp, lbl, sa, sb);
insert into historic_results (trip_id, kind, golfer_id, team_name, value, label, details)
select pg_temp.t(y), 'player_weekend', pg_temp.g(n), team, pts, w || '-' || l || '-' || h, jsonb_build_object('wins', w, 'losses', l, 'halves', h)
from (values
  (2024,'Tim Roake','Team Roake',6,3,2,1),
  (2024,'Jerry Cupples','Team Roake',6,3,2,1),
  (2024,'Nick Simkovich','Team Bordino',7.5,3,2,1),
  (2024,'Joe Orlando','Team Bordino',7.5,3,2,1),
  (2024,'Jerry Bartiromo','Team Pimento',1,0,6,0),
  (2024,'Buster Nichols','Team Pimento',1,0,6,0),
  (2024,'CJ Bordino','Team Bordino',8,4,2,0),
  (2024,'Jamie Rivera','Team Bordino',10,6,0,0),
  (2024,'Chris Shore','Team Arthur',4,1,4,1),
  (2024,'Pat McManus','Team Arthur',3,0,5,1),
  (2024,'Scott Brash','Team Pimento',6.5,5,0,1),
  (2024,'Matt Nichay','Team Pimento',6.5,5,0,1),
  (2024,'Pete Arthur','Team Arthur',8.5,6,0,0),
  (2024,'Joseph Mastrobattista','Team Arthur',6.5,4,2,0),
  (2024,'Brian Martin','Team Roake',3.5,1,5,0),
  (2024,'George Martin','Team Roake',2.5,0,6,0),
  (2025,'CJ Bordino','Team Cupples',6.5,2,3,1),
  (2025,'Joseph Mastrobattista','Team Cupples',7.5,3,2,1),
  (2025,'Steve Fernandez','Team Fernandez',5.5,2,3,1),
  (2025,'Nick Simkovich','Team Fernandez',5.5,2,3,1),
  (2025,'Matt Bordino','Team Cupples',8,4,2,0),
  (2025,'Jerry Cupples','Team Cupples',5,1,5,0),
  (2025,'George Martin','Team Rivera',6,4,2,0),
  (2025,'Pete Arthur','Team Rivera',4,2,4,0),
  (2025,'Scott Brash','Team Fernandez',8,5,1,0),
  (2025,'Jerry Bartiromo','Team Fernandez',9,6,0,0),
  (2025,'Tim Roake','Team Rivera',5,3,3,0),
  (2025,'Jamie Rivera','Team Rivera',2,0,6,0)
) v(y, n, team, pts, w, l, h);
update historic_results h set value = v.pts, label = v.w || '-' || v.l || '-' || v.hh,
  details = h.details || jsonb_build_object('wins', v.w, 'losses', v.l, 'halves', v.hh, 'position', v.pos)
from (values (2024,'Team Bordino',16.5,12,5,1,1), (2024,'Team Arthur',11,8,9,1,2), (2024,'Team Pimento',9.5,8,9,1,3), (2024,'Team Roake',9,6,11,1,4), (2025,'Team Fernandez',13.5,10,5,1,1), (2025,'Team Cupples',11.5,7,8,1,2), (2025,'Team Rivera',8,6,10,0,3)) v(y, team, pts, w, l, hh, pos)
where h.trip_id = pg_temp.t(v.y) and h.kind = 'team_record' and h.team_name = v.team;
update teams te set final_points = v.pts, final_position = v.pos
from (values (2024,'Team Bordino',16.5,12,5,1,1), (2024,'Team Arthur',11,8,9,1,2), (2024,'Team Pimento',9.5,8,9,1,3), (2024,'Team Roake',9,6,11,1,4), (2025,'Team Fernandez',13.5,10,5,1,1), (2025,'Team Cupples',11.5,7,8,1,2), (2025,'Team Rivera',8,6,10,0,3)) v(y, team, pts, w, l, hh, pos)
where te.trip_id = pg_temp.t(v.y) and te.name = v.team;
update trips set notes = 'Fri scramble at Glen Riddle War Admiral, Sat 2v2 at Eagles Landing (Four-Ball, Scramble, Alt Shot by 6 holes), Sun singles at Bear Trap Dunes. Played as stroke play and scored the way it was at the time: Saturday, the lower score over each 6 holes wins the point; Sunday, within each foursome a lower 18-hole score beats a higher one. These reproduce the original app totals exactly: Bordino 16.5, Arthur 11, Pimento 9.5, Roake 9. Dave Pinto could not make it, so Team Pinto became Team Pimento.' where year = 2024;
update trips set notes = 'Three teams of 4. Fri scramble at Arrowhead CC (4-3-2 for three teams), Sat 2v2 at Tidewater, Sun singles at MBN Kings North. Played as stroke play and scored that way: Saturday, the lower score over each 6 holes wins the point; Sunday, within each foursome a lower 18-hole score beats a higher one (teammate pairings count for the players but not for team points). MVP: Jerry Bartiromo.' where year = 2025;
commit;
