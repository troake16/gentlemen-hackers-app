-- When the admin adds or changes a golfer's email, link it to an existing login with that email.
create or replace function link_golfer_email_to_user() returns trigger
language plpgsql security definer set search_path = public, auth as $$
begin
  if new.email is not null and (tg_op = 'INSERT' or new.email is distinct from old.email) then
    new.email := lower(trim(new.email));
    if new.user_id is null then
      select u.id into new.user_id from auth.users u
       where lower(u.email) = new.email
         and not exists (select 1 from public.golfers g where g.user_id = u.id);
    end if;
  end if;
  return new;
end;
$$;
revoke execute on function public.link_golfer_email_to_user() from public, anon, authenticated;
create trigger golfers_link_email before insert or update of email on golfers
  for each row execute function link_golfer_email_to_user();
