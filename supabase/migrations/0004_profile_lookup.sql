-- Qless 0004: profile lookup for team invites (MVP)
-- Run in the Supabase SQL editor AFTER 0003.
-- Lets a manager resolve ONE exact email to a user id without
-- exposing the whole profiles table for enumeration.

create or replace function public.find_profile_by_email(p_email text)
returns uuid
language sql
security definer
set search_path = public
stable
as $$
  select id from public.profiles
  where lower(email) = lower(btrim(p_email))
  limit 1
$$;

revoke all on function public.find_profile_by_email(text) from anon;
grant execute on function public.find_profile_by_email(text) to authenticated;
