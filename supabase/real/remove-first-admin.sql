-- Takes the first admin and the school's settings away again, when scripts/create-first-admin.mjs was run with a wrong
-- email. Then run that script again. It refuses as soon as there is anyone or anything else in the school.
--   npx supabase db query --remote=PROJECT -f supabase/real/remove-first-admin.sql
do $$
begin
  if exists (select from public.classes) or exists (select from public.students) or (select count(*) from auth.users) <> 1 then
    raise exception 'The school is in use, or there is nobody to remove. Nothing was changed.';
  end if;
  set local session_replication_role = replica;  -- the database never lets the only admin go otherwise
  delete from public.staff;
  delete from public.profiles;
  delete from public.school_settings;
  delete from auth.sessions;
  delete from auth.refresh_tokens;
  delete from auth.mfa_amr_claims;
  delete from auth.one_time_tokens;
  delete from auth.identities;
  delete from auth.users;
end
$$;
