-- Gentlemen Hackers Golf Club: initial schema.
-- All scoring is GROSS (no handicaps). Points and standings are computed in the
-- app from raw hole scores by src/lib/scoring, so the database stores facts only.

create extension if not exists "pgcrypto";

-- ---------------------------------------------------------------------------
-- Golfers & access
-- ---------------------------------------------------------------------------

create type member_role as enum ('admin', 'member', 'spectator');

-- A golfer exists before they ever sign in. `email` is the allowlist entry;
-- on first login the auth user is linked to the golfer with the same email.
create table golfers (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid unique references auth.users (id) on delete set null,
  email         text unique not null,
  role          member_role not null default 'member',
  first_name    text not null,
  last_name     text not null,
  nickname      text,
  bio           text,                      -- written by the admin
  tagline       text,                      -- written by the golfer
  avatar_path   text,                      -- path in the `avatars` storage bucket
  links         jsonb not null default '[]'::jsonb, -- [{label, url}] e.g. GHIN, 18Birdies, The Grint
  first_year    int,                       -- first trip attended
  active        boolean not null default true,
  created_at    timestamptz not null default now()
);

create or replace function is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from golfers where user_id = auth.uid() and role = 'admin');
$$;

create or replace function is_member() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from golfers where user_id = auth.uid() and role in ('admin', 'member'));
$$;

create or replace function is_allowed() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from golfers where user_id = auth.uid());
$$;

create or replace function my_golfer_id() returns uuid
language sql stable security definer set search_path = public as $$
  select id from golfers where user_id = auth.uid();
$$;

-- Link a fresh auth user to their allowlisted golfer row by email.
create or replace function link_golfer_on_signup() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  update golfers set user_id = new.id
   where lower(email) = lower(new.email) and user_id is null;
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function link_golfer_on_signup();

-- Golfers may edit only their own self-service fields.
create or replace function guard_golfer_self_edit() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  -- auth.uid() is null for the signup trigger and service-role jobs; RLS already blocks anon.
  if auth.uid() is null or is_admin() then return new; end if;
  if new.email is distinct from old.email or new.role is distinct from old.role
     or new.bio is distinct from old.bio or new.user_id is distinct from old.user_id
     or new.active is distinct from old.active then
    raise exception 'Only the admin can change that field';
  end if;
  return new;
end;
$$;

create trigger golfers_self_edit before update on golfers
  for each row execute function guard_golfer_self_edit();

-- ---------------------------------------------------------------------------
-- Trips, teams, courses
-- ---------------------------------------------------------------------------

create table trips (
  id            uuid primary key default gen_random_uuid(),
  year          int not null unique,
  name          text not null,              -- e.g. "Ocean City, MD"
  location      text,
  start_date    date,
  end_date      date,
  first_tee_at  timestamptz,                -- drives the countdown
  is_active     boolean not null default false,
  logo_path     text,
  lodging       jsonb not null default '{}'::jsonb, -- {name, address, check_in, check_out, notes}
  rules_md      text,                       -- Rule Book tab
  -- Partial history from past years can be stored without round detail:
  champion_team_name text,
  mvp_golfer_id uuid references golfers (id),
  notes         text,
  created_at    timestamptz not null default now()
);
create unique index one_active_trip on trips (is_active) where is_active;

create table teams (
  id          uuid primary key default gen_random_uuid(),
  trip_id     uuid not null references trips (id) on delete cascade,
  name        text not null,
  color       text not null default '#1e3a8a',
  logo_path   text,
  captain_id  uuid references golfers (id),
  final_position int,                       -- for archived trips / imports
  final_points   numeric(5,1),
  unique (trip_id, name)
);

create table team_members (
  team_id    uuid not null references teams (id) on delete cascade,
  golfer_id  uuid not null references golfers (id) on delete cascade,
  trip_id    uuid not null references trips (id) on delete cascade,
  primary key (team_id, golfer_id),
  unique (trip_id, golfer_id)              -- one team per golfer per trip
);

create table courses (
  id         uuid primary key default gen_random_uuid(),
  name       text not null unique,
  address    text,
  latitude   double precision,
  longitude  double precision,
  website    text
);

create table tees (
  id         uuid primary key default gen_random_uuid(),
  course_id  uuid not null references courses (id) on delete cascade,
  name       text not null,                -- "Green", "Blue/White Combo"
  par        int[] not null check (array_length(par, 1) = 18),
  yardage    int[] check (yardage is null or array_length(yardage, 1) = 18),
  rating     numeric(4,1),
  slope      int,
  unique (course_id, name)
);

-- ---------------------------------------------------------------------------
-- Itinerary & checklist
-- ---------------------------------------------------------------------------

create table itinerary_items (
  id         uuid primary key default gen_random_uuid(),
  trip_id    uuid not null references trips (id) on delete cascade,
  starts_at  timestamptz not null,
  ends_at    timestamptz,
  title      text not null,
  details    text,
  location   text,
  course_id  uuid references courses (id),
  sort       int not null default 0
);

-- Admin-managed checklist ("Deposit paid", "Flight booked") per golfer.
create table checklist_items (
  id       uuid primary key default gen_random_uuid(),
  trip_id  uuid not null references trips (id) on delete cascade,
  label    text not null,
  due_date date,
  sort     int not null default 0
);

create table checklist_status (
  item_id    uuid not null references checklist_items (id) on delete cascade,
  golfer_id  uuid not null references golfers (id) on delete cascade,
  done       boolean not null default false,
  updated_at timestamptz not null default now(),
  primary key (item_id, golfer_id)
);

-- ---------------------------------------------------------------------------
-- Rounds, groups, matches, scores
-- ---------------------------------------------------------------------------

create type round_format as enum ('team_scramble', 'pairs_rotation', 'singles_rotation');
create type round_status as enum ('scheduled', 'live', 'final');
create type match_format as enum ('two_man_scramble', 'four_ball', 'modified_alt_shot', 'singles');

create table rounds (
  id          uuid primary key default gen_random_uuid(),
  trip_id     uuid not null references trips (id) on delete cascade,
  day_number  int not null,                -- 1 = Friday, 2 = Saturday, 3 = Sunday
  play_date   date,
  format      round_format not null,
  course_id   uuid references courses (id),
  tee_id      uuid references tees (id),   -- default tees; groups can override
  status      round_status not null default 'scheduled',
  locked      boolean not null default false, -- admin finalized; no more edits
  unique (trip_id, day_number)
);

-- A tee-time group. Friday: one team. Saturday: two pairs. Sunday: four singles players.
create table groups (
  id         uuid primary key default gen_random_uuid(),
  round_id   uuid not null references rounds (id) on delete cascade,
  name       text not null,                -- "Group 1"
  tee_time   timestamptz,
  tee_id     uuid references tees (id),    -- per-group tees (e.g. Sunday by skill)
  scorer_id  uuid references golfers (id),
  sort       int not null default 0
);

create table group_players (
  group_id   uuid not null references groups (id) on delete cascade,
  golfer_id  uuid not null references golfers (id) on delete cascade,
  team_id    uuid not null references teams (id) on delete cascade,
  side       text,                         -- Saturday pair label 'A' / 'B'
  seed       int,                          -- Sunday seed 1-4 within the group
  primary key (group_id, golfer_id)
);

-- One 6-hole mini-match worth 1 point. Generated from the group, editable by admin.
create table matches (
  id            uuid primary key default gen_random_uuid(),
  round_id      uuid not null references rounds (id) on delete cascade,
  group_id      uuid not null references groups (id) on delete cascade,
  segment       int not null check (segment between 1 and 3),
  format        match_format not null,
  team_a_id     uuid not null references teams (id),
  team_b_id     uuid not null references teams (id),
  side_a        uuid[] not null,          -- golfer ids
  side_b        uuid[] not null
);

-- Raw gross scores. Exactly one of golfer_id / side_key is set:
-- golfer_id for individual balls (four-ball, singles), side_key for a shared
-- ball (Friday team scramble = team id; Saturday pairs = "teamId:g1+g2").
create table hole_scores (
  id          uuid primary key default gen_random_uuid(),
  round_id    uuid not null references rounds (id) on delete cascade,
  group_id    uuid not null references groups (id) on delete cascade,
  hole        int not null check (hole between 1 and 18),
  golfer_id   uuid references golfers (id) on delete cascade,
  side_key    text,
  strokes     int not null check (strokes between 1 and 20),
  entered_by  uuid references golfers (id),
  updated_at  timestamptz not null default now(),
  check ((golfer_id is null) <> (side_key is null))
);
create unique index hole_scores_golfer on hole_scores (group_id, hole, golfer_id) where golfer_id is not null;
create unique index hole_scores_side   on hole_scores (group_id, hole, side_key)  where side_key is not null;

-- Anyone in the group (or the admin) may score for the whole group until the round is locked.
create or replace function can_score(p_group uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select is_admin() or exists (
    select 1 from group_players gp
      join groups g on g.id = gp.group_id
      join rounds r on r.id = g.round_id
     where gp.group_id = p_group and gp.golfer_id = my_golfer_id() and not r.locked
  );
$$;

-- ---------------------------------------------------------------------------
-- History (past years with partial data)
-- ---------------------------------------------------------------------------

-- Free-form records for years without full round data: titles, MVPs,
-- best/worst rounds, head-to-head results.
create table historic_results (
  id          uuid primary key default gen_random_uuid(),
  trip_id     uuid not null references trips (id) on delete cascade,
  kind        text not null,               -- 'team_finish' | 'mvp' | 'round' | 'match' | 'award'
  golfer_id   uuid references golfers (id),
  opponent_id uuid references golfers (id),
  team_name   text,
  value       numeric,                     -- score, points, position
  outcome     text,                        -- 'W' | 'L' | 'H'
  label       text,
  details     jsonb not null default '{}'::jsonb
);

create table photos (
  id         uuid primary key default gen_random_uuid(),
  trip_id    uuid references trips (id) on delete cascade,
  path       text not null,                -- storage path in `photos` bucket
  caption    text,
  posted_by  uuid references golfers (id),
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- Clubhouse wall & push notifications
-- ---------------------------------------------------------------------------

create table posts (
  id          uuid primary key default gen_random_uuid(),
  trip_id     uuid references trips (id) on delete set null,
  author_id   uuid references golfers (id) on delete cascade, -- null = system post (score update)
  body        text,
  image_path  text,
  kind        text not null default 'post', -- 'post' | 'score_update'
  created_at  timestamptz not null default now()
);

create table post_reactions (
  post_id    uuid not null references posts (id) on delete cascade,
  golfer_id  uuid not null references golfers (id) on delete cascade,
  emoji      text not null,
  primary key (post_id, golfer_id, emoji)
);

create table post_comments (
  id         uuid primary key default gen_random_uuid(),
  post_id    uuid not null references posts (id) on delete cascade,
  author_id  uuid not null references golfers (id) on delete cascade,
  body       text not null,
  created_at timestamptz not null default now()
);

create table push_subscriptions (
  id          uuid primary key default gen_random_uuid(),
  golfer_id   uuid not null references golfers (id) on delete cascade,
  endpoint    text not null unique,
  keys        jsonb not null,
  created_at  timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- Row level security
-- Everyone on the allowlist (incl. spectators) reads everything.
-- Admin writes everything. Members write their own profile, scores for their
-- group, and their own posts/reactions/comments.
-- ---------------------------------------------------------------------------

do $$
declare t text;
begin
  foreach t in array array[
    'golfers','trips','teams','team_members','courses','tees','itinerary_items',
    'checklist_items','checklist_status','rounds','groups','group_players','matches',
    'hole_scores','historic_results','photos','posts','post_reactions','post_comments'
  ] loop
    execute format('alter table %I enable row level security', t);
    execute format('create policy "%s read" on %I for select using (is_allowed())', t, t);
    execute format('create policy "%s admin write" on %I for all using (is_admin()) with check (is_admin())', t, t);
  end loop;
end $$;

alter table push_subscriptions enable row level security;
create policy "own push subs" on push_subscriptions for all
  using (golfer_id = my_golfer_id()) with check (golfer_id = my_golfer_id());

create policy "edit own profile" on golfers for update
  using (user_id = auth.uid()) with check (user_id = auth.uid());

create policy "group scoring insert" on hole_scores for insert with check (can_score(group_id));
create policy "group scoring update" on hole_scores for update using (can_score(group_id)) with check (can_score(group_id));
create policy "group scoring delete" on hole_scores for delete using (can_score(group_id));

create policy "members post" on posts for insert with check (is_member() and author_id = my_golfer_id());
create policy "own posts delete" on posts for delete using (author_id = my_golfer_id());
create policy "members react" on post_reactions for insert with check (is_member() and golfer_id = my_golfer_id());
create policy "own reactions delete" on post_reactions for delete using (golfer_id = my_golfer_id());
create policy "members comment" on post_comments for insert with check (is_member() and author_id = my_golfer_id());
create policy "own comments delete" on post_comments for delete using (author_id = my_golfer_id());
create policy "members photos" on photos for insert with check (is_member() and posted_by = my_golfer_id());

-- ---------------------------------------------------------------------------
-- Realtime: live leaderboard + wall
-- ---------------------------------------------------------------------------

alter publication supabase_realtime add table hole_scores, matches, rounds, posts, post_reactions, post_comments;

-- ---------------------------------------------------------------------------
-- Storage buckets
-- ---------------------------------------------------------------------------

insert into storage.buckets (id, name, public) values
  ('avatars', 'avatars', true),
  ('photos', 'photos', false),
  ('logos', 'logos', true)
on conflict (id) do nothing;

-- Golfers upload to avatars/<their golfer id>/...
create policy "avatar upload own" on storage.objects for insert
  with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = my_golfer_id()::text);
create policy "avatar update own" on storage.objects for update
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = my_golfer_id()::text);
create policy "photos read" on storage.objects for select
  using (bucket_id = 'photos' and is_allowed());
create policy "photos upload" on storage.objects for insert
  with check (bucket_id = 'photos' and is_member());
create policy "admin storage" on storage.objects for all
  using (is_admin()) with check (is_admin());
