-- Stroke index per hole on tees, and 9-hole loops for courses like Bear Trap Dunes
-- (three nines: Grizzly, Kodiak, Black Bear) where the 18-hole combo is only known
-- on the day. The admin picks two nines + a tee set and the app builds an ordinary
-- 18-hole `tees` row from them, so scoring keeps reading tees.par as before.

alter table tees
  add column handicap int[] check (handicap is null or array_length(handicap, 1) = 18);

create table course_nines (
  id             uuid primary key default gen_random_uuid(),
  course_id      uuid not null references courses (id) on delete cascade,
  name           text not null,                 -- "Grizzly"
  sort           int not null default 0,
  par            int[] not null check (array_length(par, 1) = 9),
  -- Men's handicap for each hole of this nine.
  handicap       int[] check (handicap is null or array_length(handicap, 1) = 9),
  -- Some cards rank a nine differently depending on its partner nine,
  -- e.g. {"Grizzly": [14,8,...], "Kodiak": [13,7,...]}. Wins over `handicap`.
  handicap_with  jsonb not null default '{}'::jsonb,
  -- Yardage per tee set for this nine: {"Back": [393,521,...], "Club": [...]}.
  yardages       jsonb not null default '{}'::jsonb,
  unique (course_id, name)
);

alter table course_nines enable row level security;
create policy "course_nines read" on course_nines for select using (is_allowed());
create policy "course_nines admin write" on course_nines for all using (is_admin()) with check (is_admin());
