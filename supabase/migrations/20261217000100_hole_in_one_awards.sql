-- Hole-in-one gets its own award kind so the Record Book can list every ace.
-- note holds where it happened, e.g. "Eagle's Landing #5 (Saturday)".
alter table awards drop constraint if exists awards_kind_check;
alter table awards add constraint awards_kind_check check (kind in ('champion', 'mvp', 'co_mvp', 'hole_in_one', 'other'));

-- Jamie Rivera's 2024 ace was first saved as an "other" award; move it to the new kind.
update awards a set kind = 'hole_in_one', note = 'Eagle''s Landing #5 (Saturday)'
from golfers g
where g.id = a.golfer_id and g.first_name = 'Jamie' and g.last_name = 'Rivera'
  and a.year = 2024 and a.kind = 'other' and a.note ilike 'Hole-in-one%';
