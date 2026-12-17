-- Course photos, blurbs, addresses and websites for the 2027 courses.
-- Photos come from each club's own website (Tim's call, 2026-12-17) and are credited
-- on the card. They ship with the app under public/courses/. Re-runnable: only fills
-- in fields that are still empty, so edits made in Admin > Courses are kept.
-- Needs migration 20261217000300_course_photos.sql first.

update courses set
  address = coalesce(address, '100 Clubhouse Dr, Ocean Pines, MD 21811'),
  website = coalesce(website, 'https://www.oceanpinesgolf.org'),
  blurb   = coalesce(blurb, 'Robert Trent Jones Sr. design from 1972, cut through native pines and wetlands. Known for its greens.'),
  photos  = case when photos = '[]'::jsonb then '[
    {"path": "/courses/ocean-pines/1.jpg", "credit": "Ocean Pines Golf Club"},
    {"path": "/courses/ocean-pines/2.jpg", "credit": "Ocean Pines Golf Club"},
    {"path": "/courses/ocean-pines/3.jpg", "credit": "Ocean Pines Golf Club"}
  ]'::jsonb else photos end
where name = 'Ocean Pines Golf Club';

update courses set
  address = coalesce(address, '11610 Masters Ln, Berlin, MD 21811'),
  website = coalesce(website, 'https://riverrungolf.com'),
  blurb   = coalesce(blurb, 'Gary Player signature course, rated four stars by Golf Digest. An open front nine, then a tighter back nine through the trees.'),
  photos  = case when photos = '[]'::jsonb then '[
    {"path": "/courses/river-run/1.jpg", "credit": "River Run Golf Club"},
    {"path": "/courses/river-run/2.jpg", "credit": "River Run Golf Club"},
    {"path": "/courses/river-run/3.jpg", "credit": "River Run Golf Club"}
  ]'::jsonb else photos end
where name = 'River Run Golf Club';

update courses set
  address = coalesce(address, '7 Clubhouse Dr, Ocean View, DE 19970'),
  website = coalesce(website, 'https://www.beartrapdunes.com'),
  blurb   = coalesce(blurb, 'Rick Jacobson design with 27 holes (Grizzly, Kodiak, Black Bear) through wetland grasses and sand dunes, near Bethany Beach.'),
  photos  = case when photos = '[]'::jsonb then '[
    {"path": "/courses/bear-trap-dunes/1.jpg", "credit": "Bear Trap Dunes Golf Club"},
    {"path": "/courses/bear-trap-dunes/2.jpg", "credit": "Bear Trap Dunes Golf Club"}
  ]'::jsonb else photos end
where name = 'Bear Trap Dunes';
