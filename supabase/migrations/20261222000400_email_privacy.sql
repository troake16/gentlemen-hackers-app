-- Login emails are private: members can read every golfer column except email. The admin reads
-- emails through admin_logins(). Changes no data.
--
-- Run this AFTER the app update is live. Older versions of the app read every column and would
-- show no golfers. Needs admin_logins() from 20261222000200_uat_fixes.sql, and stops without it.

do $$
declare cols text;
begin
  if to_regprocedure('public.admin_logins()') is null then
    raise exception 'Run uat_fixes.sql first';
  end if;

  -- Every column but email, whether or not the unused links column has been dropped yet.
  select string_agg(quote_ident(column_name), ', ') into cols
    from information_schema.columns
   where table_schema = 'public' and table_name = 'golfers' and column_name <> 'email';

  revoke select on public.golfers from anon, authenticated;
  execute format('grant select (%s) on public.golfers to anon, authenticated', cols);
end $$;

notify pgrst, 'reload schema';
