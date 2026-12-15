-- Run once, after past_trips_2017_2025.sql.
-- 1) 2025 Sunday re-scored by Tim's rule: within each foursome, the lower 18-hole score beats the higher one.
-- 2) Full 2026 results (Saturday 2v2, Sunday singles, player points) from GHGC_2026.ods, and the 2026 Bordino roster fix.
-- Running it twice would duplicate the 2026 rows.
begin;
create function pg_temp.g(n text) returns uuid language sql stable as $$ select id from golfers where first_name || ' ' || last_name = n $$;
create function pg_temp.t(y int) returns uuid language sql stable as $$ select id from trips where year = y $$;
-- 2025 Sunday: replace the seeded 6-hole conversion with Tim's rule (18-hole strokes within each foursome).
-- Old rows are kept but retired by renaming their kind, so nothing is deleted.
update historic_results set kind = kind || '_v1' where trip_id = pg_temp.t(2025) and (kind = 'player_weekend' or (kind = 'match' and details->>'format' = 'singles'));
update historic_results h set label = v.w || '-' || v.l || '-' || v.hh, details = h.details || jsonb_build_object('wins', v.w, 'losses', v.l, 'halves', v.hh)
from (values ('Team Fernandez', 9, 5, 2), ('Team Cupples', 7, 8, 1), ('Team Rivera', 6, 9, 1)) v(team, w, l, hh)
where h.trip_id = pg_temp.t(2025) and h.kind = 'team_record' and h.team_name = v.team;
insert into historic_results (trip_id, kind, golfer_id, opponent_id, team_name, outcome, label, details)
select pg_temp.t(y), case when fmt in ('singles', 'stroke_18') then 'match' else 'pairs_match' end, pg_temp.g(a), pg_temp.g(b), 'Team ' || ta, o,
  case when fmt = 'stroke_18' then 'Sunday singles, 18-hole strokes' when fmt = 'singles' then 'Sunday singles, holes ' || (seg * 6 - 5) || '-' || (seg * 6)
       else 'Saturday 2v2, holes ' || (seg * 6 - 5) || '-' || (seg * 6) end,
  jsonb_strip_nulls(jsonb_build_object('day', case when fmt = 'pairs' then 'Saturday' else 'Sunday' end, 'segment', seg, 'format', fmt, 'opponent_team', 'Team ' || tb, 'group', grp,
    'partner_id', pg_temp.g(a2), 'opponent_partner_id', pg_temp.g(b2), 'holes_won', hw, 'holes_lost', hl, 'strokes', sa, 'opponent_strokes', sb))
from (values
  (2025,'Matt Bordino','CJ Bordino',null,null,'Cupples','Cupples','W',0,'stroke_18','Match 1',null::int,null::int,9,25),
  (2025,'Matt Bordino','Scott Brash',null,null,'Cupples','Fernandez','W',0,'stroke_18','Match 1',null,null,9,15),
  (2025,'Matt Bordino','Pete Arthur',null,null,'Cupples','Rivera','W',0,'stroke_18','Match 1',null,null,9,27),
  (2025,'CJ Bordino','Scott Brash',null,null,'Cupples','Fernandez','L',0,'stroke_18','Match 1',null,null,25,15),
  (2025,'CJ Bordino','Pete Arthur',null,null,'Cupples','Rivera','W',0,'stroke_18','Match 1',null,null,25,27),
  (2025,'Scott Brash','Pete Arthur',null,null,'Fernandez','Rivera','W',0,'stroke_18','Match 1',null,null,15,27),
  (2025,'Nick Simkovich','Jamie Rivera',null,null,'Fernandez','Rivera','W',0,'stroke_18','Match 2',null,null,24,35),
  (2025,'Nick Simkovich','Tim Roake',null,null,'Fernandez','Rivera','L',0,'stroke_18','Match 2',null,null,24,11),
  (2025,'Nick Simkovich','Joseph Mastrobattista',null,null,'Fernandez','Cupples','L',0,'stroke_18','Match 2',null,null,24,21),
  (2025,'Jamie Rivera','Tim Roake',null,null,'Rivera','Rivera','L',0,'stroke_18','Match 2',null,null,35,11),
  (2025,'Jamie Rivera','Joseph Mastrobattista',null,null,'Rivera','Cupples','L',0,'stroke_18','Match 2',null,null,35,21),
  (2025,'Tim Roake','Joseph Mastrobattista',null,null,'Rivera','Cupples','W',0,'stroke_18','Match 2',null,null,11,21),
  (2025,'Jerry Cupples','Steve Fernandez',null,null,'Cupples','Fernandez','L',0,'stroke_18','Match 3',null,null,51,43),
  (2025,'Jerry Cupples','Jerry Bartiromo',null,null,'Cupples','Fernandez','L',0,'stroke_18','Match 3',null,null,51,25),
  (2025,'Jerry Cupples','George Martin',null,null,'Cupples','Rivera','L',0,'stroke_18','Match 3',null,null,51,36),
  (2025,'Steve Fernandez','Jerry Bartiromo',null,null,'Fernandez','Fernandez','L',0,'stroke_18','Match 3',null,null,43,25),
  (2025,'Steve Fernandez','George Martin',null,null,'Fernandez','Rivera','L',0,'stroke_18','Match 3',null,null,43,36),
  (2025,'Jerry Bartiromo','George Martin',null,null,'Fernandez','Rivera','W',0,'stroke_18','Match 3',null,null,25,36),
  (2026,'CJ Bordino','Nick Simkovich','Jerry Bartiromo','Jerry Cupples','McManus','Martin','L',1,'pairs',null,1,2,null,null),
  (2026,'CJ Bordino','Nick Simkovich','Jerry Bartiromo','Jerry Cupples','McManus','Martin','L',2,'pairs',null,1,4,null,null),
  (2026,'CJ Bordino','Nick Simkovich','Jerry Bartiromo','Jerry Cupples','McManus','Martin','W',3,'pairs',null,3,0,null,null),
  (2026,'Pete Arthur','Tim Roake','Steve Fernandez','George Martin','Nichols','Martin','H',1,'pairs',null,0,0,null,null),
  (2026,'Pete Arthur','Tim Roake','Steve Fernandez','George Martin','Nichols','Martin','H',2,'pairs',null,2,2,null,null),
  (2026,'Pete Arthur','Tim Roake','Steve Fernandez','George Martin','Nichols','Martin','W',3,'pairs',null,2,1,null,null),
  (2026,'Scott Brash','Jamie Rivera','Pat McManus','Dave Reinhardt','McManus','Orlando','W',1,'pairs',null,5,0,null,null),
  (2026,'Scott Brash','Jamie Rivera','Pat McManus','Dave Reinhardt','McManus','Orlando','W',2,'pairs',null,4,1,null,null),
  (2026,'Scott Brash','Jamie Rivera','Pat McManus','Dave Reinhardt','McManus','Orlando','L',3,'pairs',null,2,3,null,null),
  (2026,'Matt Bordino','Joseph Mastrobattista','Joe Orlando','Buster Nichols','Orlando','Nichols','H',1,'pairs',null,2,2,null,null),
  (2026,'Matt Bordino','Joseph Mastrobattista','Joe Orlando','Buster Nichols','Orlando','Nichols','W',2,'pairs',null,3,1,null,null),
  (2026,'Matt Bordino','Joseph Mastrobattista','Joe Orlando','Buster Nichols','Orlando','Nichols','W',3,'pairs',null,2,1,null,null),
  (2026,'Pat McManus','Steve Fernandez',null,null,'McManus','Nichols','L',1,'singles','Group 1',2,3,null,null),
  (2026,'George Martin','Steve Fernandez',null,null,'Martin','Nichols','W',2,'singles','Group 1',3,2,null,null),
  (2026,'Pete Arthur','Matt Bordino',null,null,'Nichols','Orlando','W',3,'singles','Group 2',2,1,null,null),
  (2026,'Scott Brash','Matt Bordino',null,null,'McManus','Orlando','L',2,'singles','Group 2',0,1,null,null),
  (2026,'George Martin','Pat McManus',null,null,'Martin','McManus','W',3,'singles','Group 1',4,2,null,null),
  (2026,'Jerry Bartiromo','Buster Nichols',null,null,'McManus','Nichols','L',1,'singles','Group 3',1,3,null,null),
  (2026,'Scott Brash','Pete Arthur',null,null,'McManus','Nichols','L',1,'singles','Group 2',2,3,null,null),
  (2026,'Jerry Cupples','Buster Nichols',null,null,'Martin','Nichols','L',2,'singles','Group 3',2,3,null,null),
  (2026,'Nick Simkovich','Pete Arthur',null,null,'Martin','Nichols','L',2,'singles','Group 2',2,3,null,null),
  (2026,'Steve Fernandez','Joe Orlando',null,null,'Nichols','Orlando','W',3,'singles','Group 1',5,0,null,null),
  (2026,'George Martin','Joe Orlando',null,null,'Martin','Orlando','W',1,'singles','Group 1',5,0,null,null),
  (2026,'Tim Roake','Jamie Rivera',null,null,'Martin','Orlando','W',1,'singles','Group 4',4,0,null,null),
  (2026,'Jerry Bartiromo','Dave Reinhardt',null,null,'McManus','Orlando','W',2,'singles','Group 3',3,2,null,null),
  (2026,'CJ Bordino','Joseph Mastrobattista',null,null,'McManus','Nichols','L',1,'singles','Group 4',2,3,null,null),
  (2026,'Joseph Mastrobattista','Jamie Rivera',null,null,'Nichols','Orlando','W',3,'singles','Group 4',4,1,null,null),
  (2026,'Jerry Cupples','Dave Reinhardt',null,null,'Martin','Orlando','L',1,'singles','Group 3',1,2,null,null),
  (2026,'Nick Simkovich','Matt Bordino',null,null,'Martin','Orlando','L',1,'singles','Group 2',0,2,null,null),
  (2026,'Tim Roake','Joseph Mastrobattista',null,null,'Martin','Nichols','L',2,'singles','Group 4',1,3,null,null),
  (2026,'Tim Roake','CJ Bordino',null,null,'Martin','McManus','L',3,'singles','Group 4',2,3,null,null),
  (2026,'Nick Simkovich','Scott Brash',null,null,'Martin','McManus','L',3,'singles','Group 2',0,3,null,null),
  (2026,'Jerry Cupples','Jerry Bartiromo',null,null,'Martin','McManus','L',3,'singles','Group 3',0,2,null,null),
  (2026,'Pat McManus','Joe Orlando',null,null,'McManus','Orlando','W',2,'singles','Group 1',4,0,null,null),
  (2026,'Buster Nichols','Dave Reinhardt',null,null,'Nichols','Orlando','W',3,'singles','Group 3',4,0,null,null),
  (2026,'CJ Bordino','Jamie Rivera',null,null,'McManus','Orlando','H',2,'singles','Group 4',2,2,null,null)
) v(y, a, b, a2, b2, ta, tb, o, seg, fmt, grp, hw, hl, sa, sb);
insert into historic_results (trip_id, kind, golfer_id, team_name, value, label, details)
select pg_temp.t(y), 'player_weekend', pg_temp.g(n), 'Team ' || team, pts, w || '-' || l || '-' || h, jsonb_build_object('wins', w, 'losses', l, 'halves', h)
from (values
  (2025,'Jerry Bartiromo','Fernandez',8.5,5,0,1),
  (2025,'Nick Simkovich','Fernandez',5.5,2,3,1),
  (2025,'Scott Brash','Fernandez',7.5,4,1,1),
  (2025,'Steve Fernandez','Fernandez',5.5,2,3,1),
  (2025,'Joseph Mastrobattista','Cupples',7.5,3,2,1),
  (2025,'CJ Bordino','Cupples',6.5,2,3,1),
  (2025,'Jerry Cupples','Cupples',5,1,5,0),
  (2025,'Matt Bordino','Cupples',8,4,2,0),
  (2025,'Tim Roake','Rivera',5.5,3,2,1),
  (2025,'George Martin','Rivera',6,4,2,0),
  (2025,'Pete Arthur','Rivera',4,2,4,0),
  (2025,'Jamie Rivera','Rivera',2.5,0,5,1),
  (2026,'Tim Roake','Martin',6,1,3,2),
  (2026,'Jerry Cupples','Martin',6,2,4,0),
  (2026,'George Martin','Martin',8,3,1,2),
  (2026,'Nick Simkovich','Martin',6,2,4,0),
  (2026,'Jamie Rivera','Orlando',2.5,1,4,1),
  (2026,'Dave Reinhardt','Orlando',3,2,4,0),
  (2026,'Matt Bordino','Orlando',5.5,4,1,1),
  (2026,'Joe Orlando','Orlando',3.5,2,3,1),
  (2026,'Scott Brash','McManus',5.5,3,3,0),
  (2026,'Jerry Bartiromo','McManus',5.5,3,3,0),
  (2026,'CJ Bordino','McManus',5,2,3,1),
  (2026,'Pat McManus','McManus',5.5,3,3,0)
) v(y, n, team, pts, w, l, h);

-- 2026 rosters from the full results file: CJ (Carmine) Bordino was on McManus, Matt Bordino on Orlando.
update team_members m set team_id = (select id from teams where trip_id = pg_temp.t(2026) and name = v.team)
from (values ('CJ Bordino', 'Team McManus'), ('Matt Bordino', 'Team Orlando')) v(n, team)
where m.trip_id = pg_temp.t(2026) and m.golfer_id = pg_temp.g(v.n);
update trips set notes = replace(notes, 'Played as stroke play; converted to match play from the hole-by-hole scores.', 'Played as stroke play. Saturday converted to 6-hole match play from the hole-by-hole scores. Sunday: within each foursome, a lower 18-hole score beats a higher one (each pairing is one match; teammate pairings count for the players but not for team points).')
  where year = 2025;
commit;
