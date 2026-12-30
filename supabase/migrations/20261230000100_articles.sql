-- News articles: written as drafts, then published for the whole club.
--
--   * Golfers and spectators can only read published articles. Drafts are the admin's alone.
--   * Publishing posts one announcement in the Clubhouse, however the status gets changed.
--     Moving an article back to draft hides that announcement (and its comments) until the
--     article is published again; it isn't posted or pushed twice.
--   * Articles belong to the club, not a trip, so practice mode can read but not change them.
-- Safe to run more than once. Nothing is deleted.

begin;

create table if not exists articles (
  id           uuid primary key default gen_random_uuid(),
  title        text not null default '',
  summary      text,                         -- one or two lines, shown in lists and the announcement
  body         text not null default '',     -- see src/lib/text-blocks.ts for the formatting
  byline       text,
  cover_path   text,                         -- photos bucket: articles/<article id>/<file>.jpg
  status       text not null default 'draft' check (status in ('draft', 'published')),
  published_at timestamptz,                  -- first time it was published
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  constraint articles_published_has_title check (status = 'draft' or btrim(title) <> '')
);
create index if not exists articles_published_idx on articles (published_at desc) where status = 'published';

alter table articles enable row level security;
revoke all on articles from anon;
grant select, insert, update, delete on articles to authenticated;
grant all on articles to service_role;

drop policy if exists "articles read" on articles;
create policy "articles read" on articles for select using (is_allowed() and status = 'published');
drop policy if exists "articles admin write" on articles;
create policy "articles admin write" on articles for all using (is_admin()) with check (is_admin());

drop policy if exists "practice insert" on articles;
create policy "practice insert" on articles as restrictive for insert with check (not practice_mode());
drop policy if exists "practice update" on articles;
create policy "practice update" on articles as restrictive for update using (not practice_mode()) with check (not practice_mode());
drop policy if exists "practice delete" on articles;
create policy "practice delete" on articles as restrictive for delete using (not practice_mode());

-- ---------------------------------------------------------------------------
-- The Clubhouse announcement
-- ---------------------------------------------------------------------------

alter table posts add column if not exists article_id uuid unique references articles (id) on delete cascade;

-- An announcement is only as visible as its article.
drop policy if exists "article posts follow the article" on posts;
create policy "article posts follow the article" on posts as restrictive for select
  using (article_id is null or article_id in (select id from articles));
-- Only the admin can make a post that looks like an announcement.
drop policy if exists "article posts are the admin's" on posts;
create policy "article posts are the admin's" on posts as restrictive for insert
  with check ((article_id is null and kind <> 'article') or is_admin());
drop policy if exists "article posts stay the admin's" on posts;
create policy "article posts stay the admin's" on posts as restrictive for update
  using (true) with check ((article_id is null and kind <> 'article') or is_admin());

create or replace function stamp_article() returns trigger
language plpgsql set search_path = public as $$
begin
  new.updated_at := now();
  if new.status = 'published' then
    new.published_at := coalesce(new.published_at, now());
  end if;
  return new;
end;
$$;
revoke execute on function stamp_article() from public, anon, authenticated;
create or replace trigger articles_stamp before insert or update on articles
  for each row execute function stamp_article();

create or replace function announce_article() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into posts (kind, article_id, author_id, trip_id, body)
  values ('article', new.id, my_golfer_id(),
          (select id from trips where is_active and not is_practice limit 1),
          concat_ws(E'\n', 'New article: ' || btrim(new.title), nullif(btrim(new.summary), '')))
  on conflict (article_id) do nothing;
  return null;
end;
$$;
revoke execute on function announce_article() from public, anon, authenticated;
create or replace trigger articles_announce_new after insert on articles
  for each row when (new.status = 'published') execute function announce_article();
create or replace trigger articles_announce after update on articles
  for each row when (new.status = 'published' and old.status <> 'published') execute function announce_article();

-- ---------------------------------------------------------------------------
-- A draft's cover photo is as private as the draft
-- ---------------------------------------------------------------------------

drop policy if exists "article covers follow the article" on storage.objects;
create policy "article covers follow the article" on storage.objects as restrictive for select
  using (bucket_id <> 'photos' or (storage.foldername(name))[1] is distinct from 'articles'
         or (storage.foldername(name))[2] in (select id::text from public.articles));

commit;

notify pgrst, 'reload schema';
