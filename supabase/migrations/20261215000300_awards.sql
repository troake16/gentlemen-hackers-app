-- Trophy case entries that don't depend on having full trip data (older years).
create table awards (
  id         uuid primary key default gen_random_uuid(),
  golfer_id  uuid not null references golfers (id) on delete cascade,
  year       int not null,
  kind       text not null check (kind in ('champion', 'mvp', 'co_mvp', 'other')),
  note       text,
  unique (golfer_id, year, kind)
);
alter table awards enable row level security;
create policy "awards read" on awards for select using (is_allowed());
create policy "awards admin write" on awards for all using (is_admin()) with check (is_admin());
