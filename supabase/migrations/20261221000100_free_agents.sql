-- Free agents: golfers coming on a trip who may not be on a team yet.
-- A row means "he's coming". It stays put when he is drafted (team_members decides
-- the team), so taking him off a team, or Start Fresh, makes him a free agent again.
create table if not exists trip_free_agents (
  trip_id    uuid not null references trips (id) on delete cascade,
  golfer_id  uuid not null references golfers (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (trip_id, golfer_id)
);

alter table trip_free_agents enable row level security;
drop policy if exists "trip_free_agents read" on trip_free_agents;
create policy "trip_free_agents read" on trip_free_agents for select using (is_allowed());
drop policy if exists "trip_free_agents admin write" on trip_free_agents;
create policy "trip_free_agents admin write" on trip_free_agents for all using (is_admin()) with check (is_admin());

grant select, insert, update, delete on trip_free_agents to authenticated;
