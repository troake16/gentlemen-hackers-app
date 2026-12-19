-- Start Fresh keeps tee times. The 'matchups' and 'everything' levels used to delete
-- the groups, and the tee times live on the groups, so they went too. Now those levels
-- keep each group (name, tee time, tees) and only clear its players, scorer and
-- matches, leaving "Players TBD" tee times ready to fill in again.
--   'scores'    : hole scores + auto score posts; rounds back to scheduled/unlocked
--   'matchups'  : the above + players in each tee time, scorers and matches
--   'everything': the above + team rosters (team names, colors and crests stay)
create or replace function public.reset_active_trip(p_level text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_trip trips%rowtype;
  v_scores int := 0;
  v_posts int := 0;
  v_groups int := 0;
  v_members int := 0;
begin
  if not is_admin() then
    raise exception 'Only the admin can reset the trip';
  end if;
  if p_level not in ('scores', 'matchups', 'everything') then
    raise exception 'Unknown reset level %', p_level;
  end if;
  select * into v_trip from trips where is_active order by year desc limit 1;
  if not found then
    raise exception 'No active trip';
  end if;
  if v_trip.year < extract(year from now())::int then
    raise exception 'Refusing to reset % because it is a past trip', v_trip.year;
  end if;

  delete from hole_scores where round_id in (select id from rounds where trip_id = v_trip.id);
  get diagnostics v_scores = row_count;
  delete from posts where trip_id = v_trip.id and kind = 'score_update';
  get diagnostics v_posts = row_count;
  update rounds set status = 'scheduled', locked = false where trip_id = v_trip.id;

  if p_level in ('matchups', 'everything') then
    -- Keep the groups so their tee times survive; empty them instead.
    delete from matches where round_id in (select id from rounds where trip_id = v_trip.id);
    delete from group_players where group_id in (
      select g.id from groups g join rounds r on r.id = g.round_id where r.trip_id = v_trip.id
    );
    update groups set scorer_id = null
      where round_id in (select id from rounds where trip_id = v_trip.id);
    get diagnostics v_groups = row_count;
  end if;

  if p_level = 'everything' then
    delete from team_members where team_id in (select id from teams where trip_id = v_trip.id);
    get diagnostics v_members = row_count;
  end if;

  return jsonb_build_object('year', v_trip.year, 'scores', v_scores, 'posts', v_posts, 'groups', v_groups, 'roster_spots', v_members);
end;
$$;

revoke execute on function public.reset_active_trip(text) from public, anon;
grant execute on function public.reset_active_trip(text) to authenticated;
