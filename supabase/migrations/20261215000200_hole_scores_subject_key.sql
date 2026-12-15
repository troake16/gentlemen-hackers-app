-- One upsert target for both kinds of score rows (individual ball or shared side ball).
alter table hole_scores add column subject text generated always as (coalesce(golfer_id::text, side_key)) stored;
alter table hole_scores add constraint hole_scores_unique_subject unique (group_id, hole, subject);
-- Stamp who entered/changed a score and when.
create or replace function stamp_hole_score() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  new.updated_at := now();
  new.entered_by := coalesce(my_golfer_id(), new.entered_by);
  return new;
end;
$$;
revoke execute on function public.stamp_hole_score() from public, anon, authenticated;
create trigger hole_scores_stamp before insert or update on hole_scores
  for each row execute function stamp_hole_score();
