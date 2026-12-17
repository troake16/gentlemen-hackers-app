-- Course photos for the Home "The weekend" cards and the Trip schedule.
-- photos is an ordered list of {"path": text, "credit": text|null}. path is either
-- a site path that ships with the app (/courses/<slug>/1.jpg) or a path in the
-- public `logos` bucket (courses/<course id>/<uuid>.jpg) uploaded from Admin > Courses.
-- The first photo is the cover. Admin writes via the existing "admin write" and
-- "admin storage" policies; everyone who can read courses can read this.
alter table courses
  add column if not exists photos jsonb not null default '[]'::jsonb,
  add column if not exists blurb text;
