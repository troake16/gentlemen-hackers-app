-- Admin "start fresh" for testing the live flow. Only ever touches the ACTIVE trip,
-- and refuses a trip from a past year, so the archive (past trips, historic_results,
-- awards) can never be reached from here.
--   'scores'    : hole scores + auto score posts; rounds back to scheduled/unlocked
--   'matchups'  : the above + groups, tee-time pairings and matches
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
    -- group_players and matches cascade from groups.
    delete from groups where round_id in (select id from rounds where trip_id = v_trip.id);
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
