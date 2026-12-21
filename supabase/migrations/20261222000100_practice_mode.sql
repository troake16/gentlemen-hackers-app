-- Practice mode: a hidden copy of the active trip that only the admin can see, for
-- testing scoring and app changes while the group is using the app.
--
-- How it works
--   * The copy is an ordinary `trips` row with is_practice = true, so every screen works on
--     it unchanged. start_practice() makes (or remakes) it from the real active trip.
--   * The app sends the header `x-practice: 1` while the admin has practice mode on. With it,
--     the admin sees the practice trip in place of the real active one and can only write to
--     the practice trip. Without it, the practice trip can't be seen or written.
--   * All of this is enforced here with RESTRICTIVE policies, which are ANDed with the
--     existing ones: they can only take access away, never grant it.
--   * Practice posts never send notifications.
--
-- Any new table that hangs off a trip needs adding to the policy list below.
-- Safe to run more than once.

begin;

alter table trips add column if not exists is_practice boolean not null default false;

-- One trip per year and one active trip, counted separately for real and practice.
alter table trips drop constraint if exists trips_year_key;
alter table trips drop constraint if exists trips_year_practice_key;
alter table trips add constraint trips_year_practice_key unique (year, is_practice);
drop index if exists one_active_trip;
create unique index one_active_trip on trips (is_practice) where is_active;
create unique index if not exists one_practice_trip on trips (is_practice) where is_practice;

-- ---------------------------------------------------------------------------
-- Helpers
-- ---------------------------------------------------------------------------

-- Is this request from the admin with practice mode on? Always false for anyone else.
create or replace function practice_mode() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce(nullif(current_setting('request.headers', true), '')::json ->> 'x-practice', '') = '1' and is_admin();
$$;

-- Can this trip be read right now? Realtime has no request headers, so live updates for the
-- practice trip go to the admin either way (the app ignores rows for a trip it isn't showing).
create or replace function trip_shown(p_practice boolean, p_active boolean) returns boolean
language sql stable security definer set search_path = public as $$
  select case
    when p_practice then practice_mode() or (nullif(current_setting('request.headers', true), '') is null and is_admin())
    else not (p_active and practice_mode())
  end;
$$;

create or replace function is_practice_trip(p_trip uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select is_practice from trips where id = p_trip), false);
$$;

-- Writes must match the mode: practice writes only touch the practice trip, and the reverse.
create or replace function trip_writable(p_trip uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select is_practice_trip(p_trip) = practice_mode();
$$;
create or replace function round_writable(p_round uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select trip_writable((select trip_id from rounds where id = p_round));
$$;
create or replace function group_writable(p_group uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select round_writable((select round_id from groups where id = p_group));
$$;
create or replace function checklist_item_writable(p_item uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select trip_writable((select trip_id from checklist_items where id = p_item));
$$;
create or replace function post_writable(p_post uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select trip_writable((select trip_id from posts where id = p_post));
$$;

revoke execute on function practice_mode(), trip_shown(boolean, boolean), is_practice_trip(uuid), trip_writable(uuid),
  round_writable(uuid), group_writable(uuid), checklist_item_writable(uuid), post_writable(uuid) from public, anon;
grant execute on function practice_mode(), trip_shown(boolean, boolean), is_practice_trip(uuid), trip_writable(uuid),
  round_writable(uuid), group_writable(uuid), checklist_item_writable(uuid), post_writable(uuid) to authenticated, service_role;

-- ---------------------------------------------------------------------------
-- Policies. Child tables read through their parent, so hiding the trip hides everything in it.
-- ---------------------------------------------------------------------------

do $$
declare
  r record;
begin
  for r in
    select * from (values
      ('trips',            'trip_shown(is_practice, is_active)',                  'is_practice = practice_mode()'),
      ('teams',            'trip_id in (select id from trips)',                   'trip_writable(trip_id)'),
      ('team_members',     'trip_id in (select id from trips)',                   'trip_writable(trip_id)'),
      ('trip_free_agents', 'trip_id in (select id from trips)',                   'trip_writable(trip_id)'),
      ('itinerary_items',  'trip_id in (select id from trips)',                   'trip_writable(trip_id)'),
      ('checklist_items',  'trip_id in (select id from trips)',                   'trip_writable(trip_id)'),
      ('historic_results', 'trip_id in (select id from trips)',                   'trip_writable(trip_id)'),
      ('rounds',           'trip_id in (select id from trips)',                   'trip_writable(trip_id)'),
      ('photos',           'trip_id is null or trip_id in (select id from trips)', 'trip_writable(trip_id)'),
      -- In practice mode the Clubhouse holds practice posts only.
      ('posts',            'case when practice_mode() then is_practice_trip(trip_id) else trip_id is null or trip_id in (select id from trips) end',
                                                                                  'trip_writable(trip_id)'),
      ('groups',           'round_id in (select id from rounds)',                 'round_writable(round_id)'),
      ('matches',          'round_id in (select id from rounds)',                 'round_writable(round_id)'),
      ('hole_scores',      'round_id in (select id from rounds)',                 'round_writable(round_id) and group_writable(group_id)'),
      ('group_players',    'group_id in (select id from groups)',                 'group_writable(group_id)'),
      ('checklist_status', 'item_id in (select id from checklist_items)',         'checklist_item_writable(item_id)'),
      ('post_reactions',   'post_id in (select id from posts)',                   'post_writable(post_id)'),
      ('post_comments',    'post_id in (select id from posts)',                   'post_writable(post_id)'),
      -- Club-wide records have no practice copy, so practice mode can't change them.
      ('golfers',          'true',                                                'not practice_mode()'),
      ('courses',          'true',                                                'not practice_mode()'),
      ('course_nines',     'true',                                                'not practice_mode()'),
      ('awards',           'true',                                                'not practice_mode()')
    ) as v(tbl, shown, writable)
  loop
    execute format('drop policy if exists "practice read" on %I', r.tbl);
    execute format('drop policy if exists "practice insert" on %I', r.tbl);
    execute format('drop policy if exists "practice update" on %I', r.tbl);
    execute format('drop policy if exists "practice delete" on %I', r.tbl);
    if r.shown <> 'true' then
      execute format('create policy "practice read" on %I as restrictive for select using (%s)', r.tbl, r.shown);
    end if;
    execute format('create policy "practice insert" on %I as restrictive for insert with check (%s)', r.tbl, r.writable);
    execute format('create policy "practice update" on %I as restrictive for update using (%s) with check (%s)', r.tbl, r.writable, r.writable);
    execute format('create policy "practice delete" on %I as restrictive for delete using (%s)', r.tbl, r.writable);
  end loop;
end $$;

-- ---------------------------------------------------------------------------
-- Clubhouse: practice posts don't notify anyone, and go when the practice trip goes
-- (posts.trip_id is "on delete set null", which would otherwise turn them into real posts).
-- ---------------------------------------------------------------------------

create or replace trigger posts_push after insert on public.posts
  for each row when (not public.is_practice_trip(new.trip_id)) execute function app_private.notify_post();

create or replace function clear_practice_trip() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  delete from posts where trip_id = old.id;
  -- matches point at teams without a cascade, so they have to go before the teams do.
  delete from matches where round_id in (select id from rounds where trip_id = old.id);
  return old;
end;
$$;
revoke execute on function clear_practice_trip() from public, anon, authenticated;
create or replace trigger trips_clear_practice before delete on trips
  for each row when (old.is_practice) execute function clear_practice_trip();

-- ---------------------------------------------------------------------------
-- Make (or remake) the practice copy
-- ---------------------------------------------------------------------------

-- Copies the active trip's details, teams, rosters, checklist, rounds, tee times and
-- matchups. Scores and posts start empty and rounds start unlocked. Rows are copied through
-- jsonb so columns added later come along without changing this function.
create or replace function public.start_practice()
returns uuid language plpgsql security definer set search_path = public as $$
declare
  v_src trips%rowtype;
  v_trip uuid := gen_random_uuid();
  -- old id -> new id for every copied trip, team, round, group and checklist item
  m jsonb;
begin
  if not is_admin() then
    raise exception 'Only the admin can use practice mode';
  end if;
  select * into v_src from trips where is_active and not is_practice;
  if not found then
    raise exception 'There is no active trip to copy';
  end if;

  delete from trips where is_practice;

  select jsonb_object_agg(id, new_id) into m from (
    select id, gen_random_uuid() as new_id from teams where trip_id = v_src.id
    union all select id, gen_random_uuid() from rounds where trip_id = v_src.id
    union all select g.id, gen_random_uuid() from groups g join rounds r on r.id = g.round_id where r.trip_id = v_src.id
    union all select id, gen_random_uuid() from checklist_items where trip_id = v_src.id
    union all select v_src.id, v_trip
  ) x;

  insert into trips select (jsonb_populate_record(null::trips, to_jsonb(v_src)
    || jsonb_build_object('id', v_trip, 'is_practice', true, 'champion_team_name', null, 'mvp_golfer_id', null))).*;
  insert into teams select (jsonb_populate_record(null::teams, to_jsonb(t)
    || jsonb_build_object('id', m -> t.id::text, 'trip_id', v_trip))).* from teams t where t.trip_id = v_src.id;
  insert into team_members select (jsonb_populate_record(null::team_members, to_jsonb(t)
    || jsonb_build_object('team_id', m -> t.team_id::text, 'trip_id', v_trip))).* from team_members t where t.trip_id = v_src.id;
  insert into trip_free_agents select (jsonb_populate_record(null::trip_free_agents, to_jsonb(t)
    || jsonb_build_object('trip_id', v_trip))).* from trip_free_agents t where t.trip_id = v_src.id;
  insert into itinerary_items select (jsonb_populate_record(null::itinerary_items, to_jsonb(t)
    || jsonb_build_object('id', gen_random_uuid(), 'trip_id', v_trip))).* from itinerary_items t where t.trip_id = v_src.id;
  insert into checklist_items select (jsonb_populate_record(null::checklist_items, to_jsonb(t)
    || jsonb_build_object('id', m -> t.id::text, 'trip_id', v_trip))).* from checklist_items t where t.trip_id = v_src.id;
  insert into checklist_status select (jsonb_populate_record(null::checklist_status, to_jsonb(s)
    || jsonb_build_object('item_id', m -> s.item_id::text))).* from checklist_status s where m ? s.item_id::text;
  insert into rounds select (jsonb_populate_record(null::rounds, to_jsonb(r)
    || jsonb_build_object('id', m -> r.id::text, 'trip_id', v_trip, 'status', 'scheduled', 'locked', false))).* from rounds r where r.trip_id = v_src.id;
  insert into groups select (jsonb_populate_record(null::groups, to_jsonb(g)
    || jsonb_build_object('id', m -> g.id::text, 'round_id', m -> g.round_id::text))).* from groups g where m ? g.id::text;
  insert into group_players select (jsonb_populate_record(null::group_players, to_jsonb(p)
    || jsonb_build_object('group_id', m -> p.group_id::text, 'team_id', m -> p.team_id::text))).* from group_players p where m ? p.group_id::text;
  insert into matches select (jsonb_populate_record(null::matches, to_jsonb(x)
    || jsonb_build_object('id', gen_random_uuid(), 'round_id', m -> x.round_id::text, 'group_id', m -> x.group_id::text,
                          'team_a_id', m -> x.team_a_id::text, 'team_b_id', m -> x.team_b_id::text))).* from matches x where m ? x.group_id::text;
  return v_trip;
end;
$$;
revoke execute on function public.start_practice() from public, anon;
grant execute on function public.start_practice() to authenticated;

-- ---------------------------------------------------------------------------
-- Start Fresh clears the trip you're looking at: the practice trip in practice mode, else
-- the real one. Same as before apart from the `is_practice` check.
-- ---------------------------------------------------------------------------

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
  select * into v_trip from trips where is_active and is_practice = practice_mode() order by year desc limit 1;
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

commit;

-- Tell the API about the new column and functions.
notify pgrst, 'reload schema';
