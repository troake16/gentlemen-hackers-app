-- Removes two leftovers the app doesn't use. Both were empty on 2026-12-21:
--   * itinerary_items: a table no screen ever used
--   * golfers.links: profile links, dropped from the app in PR 48
-- This can't be undone, so it stops without changing anything if either one holds data.

begin;

do $$
declare
  v_filled boolean;
begin
  if to_regclass('public.itinerary_items') is not null then
    execute 'select exists (select 1 from public.itinerary_items)' into v_filled;
    if v_filled then raise exception 'itinerary_items has rows in it, so nothing was removed'; end if;
  end if;
  if exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'golfers' and column_name = 'links') then
    execute $q$select exists (select 1 from public.golfers where links is not null and links <> '[]'::jsonb)$q$ into v_filled;
    if v_filled then raise exception 'golfers.links has data in it, so nothing was removed'; end if;
  end if;
end $$;

-- Same as in 20261222000100_practice_mode.sql, without the itinerary.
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

drop table if exists itinerary_items;
alter table golfers drop column if exists links;

commit;

notify pgrst, 'reload schema';
