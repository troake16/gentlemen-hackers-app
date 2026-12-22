-- Stories and fun stats for the trip about sections (Tim, 2026-12-22). Safe to run again:
-- each block is added to the end of trips.notes only if it isn't there yet.
begin;

update trips t set notes = concat_ws(E'\n\n', t.notes, v.story)
from (values
  (2015, 'Three of the Original 6 have never missed a trip since: Tim Roake, Pete Arthur and CJ Bordino.'),
  (2016, 'This was the first Cup, played 4 on 4. It was also the first of six titles for both Pete Arthur and Joe Orlando.'),
  (2017, 'The first trip for Jerry Cupples, Joseph Mastrobattista, Pat McManus and Nick Simkovich.'),
  (2018, 'Tim Roake won the Cup as captain. Tim, CJ Bordino and Steve Fernandez made it back-to-back titles, and Nick Simkovich won his first.'),
  (2019, 'CJ Bordino went a perfect 6-0 and still lost the Cup.

The captains, Joe Orlando and Steve Fernandez, played each other on Sunday. They halved the first two matches before Joe won the last one.'),
  (2021, 'It is the only tie on record, with both teams at 11-11-5 in 6-hole matches. Team Cupples trailed by a point with six holes to play and won the last six 3.5-2.5 to pull level.

The tiebreaker was full 18-hole matchups won, and Team McManus took it 4-3 with two tied. Pete Arthur and Tim Roake''s 2-1 win on Saturday was the difference, since the teams split the Sunday matchups 3-3.'),
  (2022, 'The most lopsided Cup on record. Team Simkovich swept the first six holes on Saturday 4-0 and never looked back, and Scott Brash went a perfect 6-0.

The bright spot for the losing side was CJ Bordino, who went unbeaten (2-0-1) against captain Nick Simkovich in singles.'),
  (2023, 'The captains, Scott Brash and Jerry Bartiromo, played each other on Sunday and finished dead even at 1-1-1.

Nick Simkovich went unbeaten at 5-0-1 to win MVP.'),
  (2024, 'Jamie Rivera had the only perfect 10-point weekend on record, going 6-0 with a hole-in-one on #5 at Eagle''s Landing on Saturday.

Team Pimento was split right down the middle. Scott Brash and Matt Nichay never lost a match, and Jerry Bartiromo and Buster Nichols never won one.'),
  (2025, 'Jerry Bartiromo went from 0-6 in 2024 to 6-0 and MVP. Jamie Rivera did the reverse, from 6-0 and MVP to 0-6.

Scott Brash and Jerry Bartiromo swept Tim Roake and Jamie Rivera on Saturday, winning the three matches by a combined 4 strokes.'),
  (2026, 'Team Nichols went into Sunday in third place, 2 points behind Team Martin, then went 11-1 in singles to win the Cup by 5. It is the best Sunday any team has had on record.

They did it in very rainy, bad weather at Bear Trap Dunes. A 4-0 sweep of Team McManus over the first six holes tied them with Martin for the lead, and a 4-0 sweep of Team Orlando over the last six finished it off. Six of the 11 wins were by a single hole.

Pete Arthur, Buster Nichols and Joseph Mastrobattista all went 3-0 on the day. The only loss was Steve Fernandez, 1 down to George Martin, who also went 3-0 and led the whole field with 8 points.')
) v(year, story)
where t.year = v.year and not t.is_practice and position(v.story in coalesce(t.notes, '')) = 0;

-- Matt Schwacke was on Team Arthur in 2017 (confirmed by Tim, 2026-12-22).
-- 2016_2018_rosters.sql still lists him on Team Bordino, so this corrects a rebuild.
update team_members m set team_id = a.id
from trips t
join teams b on b.trip_id = t.id and b.name = 'Team Bordino'
join teams a on a.trip_id = t.id and a.name = 'Team Arthur'
where t.year = 2017 and not t.is_practice and m.team_id = b.id
  and m.golfer_id = (select id from golfers where first_name = 'Matt' and last_name = 'Schwacke');

commit;
