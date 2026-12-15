-- Web push for Clubhouse posts and score updates.
-- Secrets (VAPID private key, hook secret) live in a private schema that the API never exposes.
-- Their values are inserted out of band, never committed.
create extension if not exists pg_net;

create schema if not exists app_private;
revoke all on schema app_private from public, anon, authenticated;

create table if not exists app_private.push_config (
  id            int primary key default 1 check (id = 1),
  vapid_public  text not null,
  vapid_private text not null,
  subject       text not null,
  hook_secret   text not null,
  function_url  text not null
);

-- Service-role only accessor used by the edge function.
create or replace function public.push_config()
returns table (vapid_public text, vapid_private text, subject text, hook_secret text)
language sql security definer set search_path = '' as $$
  select vapid_public, vapid_private, subject, hook_secret from app_private.push_config where id = 1;
$$;
revoke execute on function public.push_config() from public, anon, authenticated;
grant execute on function public.push_config() to service_role;

-- On every new post, ask the edge function to fan out notifications.
create or replace function app_private.notify_post()
returns trigger language plpgsql security definer set search_path = '' as $$
declare cfg app_private.push_config;
begin
  select * into cfg from app_private.push_config where id = 1;
  if cfg is null then return new; end if;
  perform net.http_post(
    url := cfg.function_url,
    body := jsonb_build_object('post_id', new.id),
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-hook-secret', cfg.hook_secret)
  );
  return new;
end $$;

create trigger posts_push after insert on public.posts
  for each row execute function app_private.notify_post();

-- Per-subscription preference: score updates only, or everything.
alter table public.push_subscriptions add column if not exists scores_only boolean not null default false;
