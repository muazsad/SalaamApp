-- Takes the first admin and the school's settings away again, when scripts/create-first-admin.mjs was run with a wrong
-- email. Then run that script again. It refuses as soon as there is anyone or anything else in the school.
--   npx supabase db query --remote=PROJECT -f supabase/real/remove-first-admin.sql
do $$
declare
  one text;
  is_used boolean;
begin
  if (select count(*) from auth.users) <> 1 then
    raise exception 'The school is in use, or there is nobody to remove. Nothing was changed.';
  end if;
  -- Every table, also one that is added later, but for the three that the script fills.
  for one in
    select relname from pg_class
    where relnamespace = 'public'::regnamespace and relkind in ('r', 'p') and relname not in ('profiles', 'staff', 'school_settings')
  loop
    execute format('select exists (select from public.%I)', one) into is_used;
    if is_used then
      raise exception 'The school is in use: there is something in %. Nothing was changed.', one;
    end if;
  end loop;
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
