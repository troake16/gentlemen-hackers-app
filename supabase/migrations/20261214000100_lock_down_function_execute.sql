-- Trigger functions are never called directly.
revoke execute on function public.link_golfer_on_signup() from public, anon, authenticated;
revoke execute on function public.guard_golfer_self_edit() from public, anon, authenticated;
-- RLS helpers: signed-in users need them for policy checks; anonymous visitors do not.
revoke execute on function public.is_admin(), public.is_member(), public.is_allowed(), public.my_golfer_id(), public.can_score(uuid) from public, anon;
grant execute on function public.is_admin(), public.is_member(), public.is_allowed(), public.my_golfer_id(), public.can_score(uuid) to authenticated;
