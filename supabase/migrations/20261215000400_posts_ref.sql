-- Auto score-update posts carry a ref (e.g. "match:<id>:final") so each event is posted once.
alter table posts add column ref text unique;
-- Allow golfers to edit their own posts' text (and admins anything, via the existing policy).
create policy "own posts update" on posts for update using (author_id = my_golfer_id()) with check (author_id = my_golfer_id());
