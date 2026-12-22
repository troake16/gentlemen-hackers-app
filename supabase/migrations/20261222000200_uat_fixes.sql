-- Fixes from the December 2026 UAT, plus the admin login view.
--   1. Changing a golfer's email moves his login to the new address.
--   2. admin_logins(): who has signed in and when they last used the app (admin only).
--   3. Golfers already on an active trip's team count as coming.
--   4. A score must belong to its group's round and players; only people in a round being
--      scored can post score updates.
--   5. Indexes on foreign keys, and one policy that was re-checked for every row.
-- Safe to run more than once. Nothing is deleted.

begin;

-- ---------------------------------------------------------------------------
-- 1. Logins follow the email
-- ---------------------------------------------------------------------------

-- When the admin sets or changes an email, link the golfer to whoever signs in with it, or to
-- nobody until they do. The old address loses access.
create or replace function link_golfer_email_to_user() returns trigger
language plpgsql security definer set search_path = public, auth as $$
declare
  v_user uuid;
begin
  if new.email is not null then
    new.email := lower(trim(new.email));
  end if;
  if tg_op = 'UPDATE' and new.email is not distinct from lower(trim(old.email)) then
    return new;
  end if;
  if new.email is not null then
    select u.id into v_user from auth.users u
     where lower(u.email) = new.email
       and not exists (select 1 from public.golfers g where g.user_id = u.id and g.id <> new.id);
  end if;
  -- The admin changing his own email keeps his current login until he signs in with the new one,
  -- so a typo can't lock him out.
  if v_user is null and tg_op = 'UPDATE' and old.user_id is not null and old.user_id = auth.uid() then
    return new;
  end if;
  new.user_id := v_user;
  return new;
end;
$$;
revoke execute on function public.link_golfer_email_to_user() from public, anon, authenticated;

-- Someone new signs up: link by email, replacing a login that belonged to an older address.
create or replace function link_golfer_on_signup() returns trigger
language plpgsql security definer set search_path = public, auth as $$
begin
  update golfers g set user_id = new.id
   where lower(g.email) = lower(new.email)
     and (g.user_id is null
          or not exists (select 1 from auth.users u where u.id = g.user_id and lower(u.email) = lower(g.email)));
  return new;
end;
$$;
revoke execute on function public.link_golfer_on_signup() from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- 2. Who has logged in
-- ---------------------------------------------------------------------------

-- One row per golfer, plus one per sign-in whose email isn't on the roster (golfer_id null).
-- last_active_at comes from login sessions, which refresh about hourly while the app is in use.
create or replace function public.admin_logins()
returns table (golfer_id uuid, email text, asked_at timestamptz, last_sign_in_at timestamptz, last_active_at timestamptz)
language plpgsql stable security definer set search_path = public, auth as $$
begin
  if not is_admin() then
    raise exception 'Only the admin can see logins';
  end if;
  return query
    select g.id,
           coalesce(g.email, u.email)::text,
           u.created_at,
           u.last_sign_in_at,
           greatest(u.last_sign_in_at,
                    (select max(greatest(s.updated_at, s.refreshed_at at time zone 'utc')) from auth.sessions s where s.user_id = u.id))
      from golfers g
      full join auth.users u on u.id = g.user_id;
end;
$$;
revoke execute on function public.admin_logins() from public, anon;
grant execute on function public.admin_logins() to authenticated;

-- ---------------------------------------------------------------------------
-- 3. Drafted golfers are coming too (the app now does this as they're added)
-- ---------------------------------------------------------------------------

insert into trip_free_agents (trip_id, golfer_id)
  select m.trip_id, m.golfer_id from team_members m join trips t on t.id = m.trip_id where t.is_active
  on conflict do nothing;

-- ---------------------------------------------------------------------------
-- 4. Scores and score updates have to make sense
-- ---------------------------------------------------------------------------

create or replace function check_hole_score() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from groups where id = new.group_id and round_id = new.round_id) then
    raise exception 'That score is for a different round than its group';
  end if;
  if new.golfer_id is not null then
    if not exists (select 1 from group_players where group_id = new.group_id and golfer_id = new.golfer_id) then
      raise exception 'That golfer isn''t in this group';
    end if;
  -- side_key is "<team id>" on Friday and "<team id>:<golfers>" on Saturday.
  elsif not exists (select 1 from group_players where group_id = new.group_id and team_id::text = split_part(new.side_key, ':', 1)) then
    raise exception 'That team isn''t in this group';
  end if;
  return new;
end;
$$;
revoke execute on function public.check_hole_score() from public, anon, authenticated;
create or replace trigger hole_scores_check_group before insert or update on hole_scores
  for each row execute function check_hole_score();

-- Is the signed-in golfer playing in a round of this trip that has had a score in the last day?
create or replace function can_post_score_update(p_trip uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select is_admin() or exists (
    select 1 from group_players gp
      join groups g on g.id = gp.group_id
      join rounds r on r.id = g.round_id
      join hole_scores s on s.group_id = g.id
     where gp.golfer_id = my_golfer_id() and r.trip_id = p_trip and s.updated_at > now() - interval '1 day');
$$;
revoke execute on function can_post_score_update(uuid) from public, anon;
grant execute on function can_post_score_update(uuid) to authenticated, service_role;

drop policy if exists "score updates come from scoring" on posts;
create policy "score updates come from scoring" on posts as restrictive for insert
  with check (kind <> 'score_update' or can_post_score_update(trip_id));
drop policy if exists "score updates stay put" on posts;
create policy "score updates stay put" on posts as restrictive for update
  using (true) with check (kind <> 'score_update' or can_post_score_update(trip_id));

-- ---------------------------------------------------------------------------
-- 5. Speed
-- ---------------------------------------------------------------------------

alter policy "edit own profile" on golfers
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

do $$
declare
  r record;
begin
  for r in
    select * from (values
      ('trips', 'mvp_golfer_id'), ('teams', 'captain_id'), ('team_members', 'golfer_id'),
      ('checklist_items', 'trip_id'), ('checklist_status', 'golfer_id'),
      ('rounds', 'course_id'), ('rounds', 'tee_id'),
      ('groups', 'round_id'), ('groups', 'tee_id'), ('groups', 'scorer_id'),
      ('group_players', 'golfer_id'), ('group_players', 'team_id'),
      ('matches', 'round_id'), ('matches', 'group_id'), ('matches', 'team_a_id'), ('matches', 'team_b_id'),
      ('hole_scores', 'round_id'), ('hole_scores', 'golfer_id'), ('hole_scores', 'entered_by'),
      ('historic_results', 'trip_id'), ('historic_results', 'golfer_id'), ('historic_results', 'opponent_id'),
      ('photos', 'posted_by'), ('posts', 'trip_id'), ('posts', 'author_id'),
      ('post_reactions', 'golfer_id'), ('post_comments', 'post_id'), ('post_comments', 'author_id'),
      ('push_subscriptions', 'golfer_id'), ('trip_free_agents', 'golfer_id')
    ) as v(tbl, col)
  loop
    execute format('create index if not exists %I on %I (%I)', r.tbl || '_' || r.col || '_idx', r.tbl, r.col);
  end loop;
end $$;

commit;

notify pgrst, 'reload schema';
