-- What was still open when every table and function was tried as the wrong person (section 20 of docs/SPEC.md).

-- A session that has ended ------------------------------------------------------------------------------
-- The pass that a phone shows with each request is good for an hour, whatever happened to its session meanwhile. So
-- the database looks the session up. The API runs this before every request, as whoever is asking.
--
-- A login that is gone is not refused: the request goes on as nobody's, and the app then shows that there is nothing
-- here, and clears the phone.

create function public.check_session() returns void
language plpgsql security definer set search_path = '' as $$
declare
  claims constant jsonb := nullif(current_setting('request.jwt.claims', true), '');
begin
  if claims ->> 'role' is distinct from 'authenticated' then
    return;                                          -- a visitor, or the server's own key
  end if;
  if exists (
    select from auth.sessions
    where id::text = claims ->> 'session_id' and user_id::text = claims ->> 'sub' and (not_after is null or not_after > now())
  ) then
    return;
  end if;
  if exists (select from auth.users where id::text = claims ->> 'sub') then
    raise exception 'This session has ended.' using errcode = 'PT401';   -- the API answers with 401
  end if;
  perform set_config('request.jwt.claims', '{"role": "authenticated"}', true);
end;
$$;
revoke execute on function public.check_session() from public;
grant execute on function public.check_session() to anon, authenticated, service_role;

alter role authenticator set pgrst.db_pre_request = 'public.check_session';

-- Words in the log --------------------------------------------------------------------------------------
-- A request that the database cannot read, such as one with words where a date belongs, was in its log with those
-- words, and an email that is in use already as well. The answer still says what was wrong.

alter role authenticator set log_min_messages = 'fatal';

notify pgrst, 'reload config';

-- What a login signs in with ------------------------------------------------------------------------------
-- Only manage-people decides that. It changes `profiles` first, and the login then has to follow it. Whoever looks
-- after the database, and signs in to it directly, is not held back.

create function private.keep_login() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.email is distinct from old.email then
    -- Whoever used the old address is signed out by manage-people. Their phone must not go on getting messages.
    delete from public.push_tokens where profile_id = new.id;
    -- For change_of_password, which looks at the end.
    perform set_config('controlpad.new_email_for', new.id::text, true);
  end if;
  if session_user <> 'supabase_auth_admin' then
    return new;
  end if;
  if new.email is distinct from old.email
     and not exists (select from public.profiles p where p.id = new.id and lower(p.email) = lower(new.email))
     or new.phone is distinct from old.phone
     and not exists (select from public.profiles p where p.id = new.id and p.phone = '+' || new.phone)
     or coalesce(new.email_change, '') <> '' or coalesce(new.phone_change, '') <> '' then
    raise exception 'Only the school changes what a login signs in with.' using errcode = '42501';
  end if;
  return new;
end;
$$;

create trigger keep_login before update of email, phone, email_change, phone_change on auth.users
for each row execute function private.keep_login();

-- Everyone signs in with a code. manage-people gives a login a password that nobody knows when it changes the email,
-- because that ends every session. In which order the two arrive does not matter: this looks when both are there.
create function private.no_own_password() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if session_user = 'supabase_auth_admin' and current_setting('controlpad.new_email_for', true) is distinct from new.id::text then
    raise exception 'Nobody gives a login a password of their own.' using errcode = '42501';
  end if;
  return null;
end;
$$;

create constraint trigger no_own_password after update of encrypted_password on auth.users
deferrable initially deferred
for each row when (new.encrypted_password is distinct from old.encrypted_password) execute function private.no_own_password();

revoke execute on function private.keep_login(), private.no_own_password() from public;

-- The list of sign-ins -----------------------------------------------------------------------------------
-- Supabase notes who signed in, with their email, and never clears it. Everything about a login that is gone goes, and
-- what is older than 30 days.

create function private.forget_old_sign_ins() returns integer
language plpgsql security definer set search_path = '' as $$
declare
  gone integer;
begin
  delete from auth.audit_log_entries a
  where a.created_at < now() - interval '30 days'
     or exists (
       select from unnest(array[a.payload ->> 'actor_id', a.payload -> 'traits' ->> 'user_id']) as about (id)
       where about.id <> '00000000-0000-0000-0000-000000000000'          -- the server itself
         and not exists (select from auth.users u where u.id::text = about.id)
     );
  get diagnostics gone = row_count;
  return gone;
end;
$$;
revoke execute on function private.forget_old_sign_ins() from public;

select cron.schedule('forget-old-sign-ins', '37 * * * *', 'select private.forget_old_sign_ins()');

-- A login that belongs to nobody here --------------------------------------------------------------------
-- It could read the names of the staff, the school's settings, the breaks and the schedules.

create function private.belongs() returns boolean
language sql stable security definer set search_path = '' as $$
  select private.is_staff() or exists (select from public.guardians where profile_id = (select auth.uid()));
$$;
revoke execute on function private.belongs() from public;
grant execute on function private.belongs() to authenticated, service_role;

alter policy "everyone reads staff names" on public.staff using ((select private.belongs()) or profile_id = (select auth.uid()));
alter policy "everyone reads" on public.school_settings using ((select private.belongs()));
alter policy "everyone reads" on public.school_breaks   using ((select private.belongs()));
alter policy "everyone reads" on public.schedules       using ((select private.belongs()));

-- Phones ------------------------------------------------------------------------------------------------
-- As in 0001, and with a limit: the sender reads the whole list every minute, so nobody may fill it. Of one person the
-- latest ten stay.

create or replace function private.register_push_token(p_token text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if p_token is null or length(p_token) not between 1 and 200 then
    raise exception 'This is not the address of a phone.' using errcode = '22023';
  end if;
  insert into public.push_tokens (token, profile_id) values (p_token, auth.uid())
  on conflict (token) do update set profile_id = excluded.profile_id, updated_at = now();
  delete from public.push_tokens where id in (
    select id from public.push_tokens where profile_id = auth.uid() and token <> p_token order by updated_at desc, id offset 9
  );
end;
$$;

-- What comes later ----------------------------------------------------------------------------------------
-- Supabase opens every new table and function in `public` to everyone, and Postgres every new function anywhere. From
-- now on they are closed until a migration opens them.

alter default privileges in schema public revoke all on tables    from anon, authenticated;
alter default privileges in schema public revoke all on sequences from anon, authenticated;
alter default privileges in schema public revoke execute on functions from anon, authenticated;
alter default privileges revoke execute on functions from public;
revoke all on all sequences in schema public from anon, authenticated;
