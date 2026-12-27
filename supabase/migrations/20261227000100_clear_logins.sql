-- Lets the admin clear logins whose email isn't on the roster (Admin > Logins).
-- Running this only adds the function. It deletes nothing by itself. Safe to run more than once.

-- Deletes the given sign-ins and returns how many went. A login that is linked to a golfer, or
-- whose email is on a golfer, is always left alone. Someone cleared can still ask for a new code.
create or replace function public.admin_clear_logins(p_emails text[]) returns integer
language plpgsql security definer set search_path = public, auth as $$
declare
  v_count integer;
begin
  if not is_admin() then
    raise exception 'Only the admin can clear logins';
  end if;
  delete from auth.users u
   where lower(u.email) in (select lower(e) from unnest(p_emails) e)
     and not exists (select 1 from public.golfers g where g.user_id = u.id or lower(g.email) = lower(u.email));
  get diagnostics v_count = row_count;
  return v_count;
end;
$$;
revoke execute on function public.admin_clear_logins(text[]) from public, anon;
grant execute on function public.admin_clear_logins(text[]) to authenticated;

notify pgrst, 'reload schema';
