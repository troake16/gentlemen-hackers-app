-- Trip photo galleries on the archived trip pages.
-- Anyone on the club allowlist (spectators too) can view. Only golfers on that
-- trip's roster (team_members, which includes the 2015 Original 6) can upload,
-- each to their own folder. Uploaders can delete their own photos; the admin
-- can delete any (existing "admin write" / "admin storage" policies).
--
-- Storage layout in the private `photos` bucket:
--   trips/<trip id>/<golfer id>/<uuid>.jpg     full size (long edge <= 2048px)
--   trips/<trip id>/<golfer id>/<uuid>-t.jpg   grid thumbnail
--   wall/<golfer id>/...                       Clubhouse wall photos (unchanged)

alter table photos
  add column if not exists thumb_path text,
  add column if not exists width int,
  add column if not exists height int;

create index if not exists photos_trip_created_idx on photos (trip_id, created_at desc);

-- Is the signed-in golfer on this trip's roster? Takes text so storage policies
-- can pass a folder name without a cast that could error on junk paths.
create or replace function on_trip_roster(p_trip text) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from team_members
     where trip_id::text = p_trip and golfer_id = my_golfer_id()
  );
$$;
revoke execute on function public.on_trip_roster(text) from public, anon;
grant execute on function public.on_trip_roster(text) to authenticated;

-- photos rows
drop policy if exists "members photos" on photos;
create policy "roster photos insert" on photos for insert
  with check (posted_by = my_golfer_id() and on_trip_roster(trip_id::text));
create policy "own photos delete" on photos for delete
  using (posted_by = my_golfer_id());

-- storage objects: split the old any-member upload rule into wall vs trips
drop policy if exists "photos upload" on storage.objects;
create policy "wall photo upload" on storage.objects for insert
  with check (bucket_id = 'photos' and (storage.foldername(name))[1] = 'wall' and is_member());
create policy "trip photo upload" on storage.objects for insert
  with check (
    bucket_id = 'photos'
    and (storage.foldername(name))[1] = 'trips'
    and (storage.foldername(name))[3] = my_golfer_id()::text
    and on_trip_roster((storage.foldername(name))[2])
  );
create policy "trip photo delete own" on storage.objects for delete
  using (
    bucket_id = 'photos'
    and (storage.foldername(name))[1] = 'trips'
    and (storage.foldername(name))[3] = my_golfer_id()::text
  );
