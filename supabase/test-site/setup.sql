-- What only the test site's database has: three logins that everyone may use, rules that keep one
-- visitor from spoiling them for the next, and a reset every night. scripts/test-site-sql.mjs fills in
-- the names in double braces and prints the whole. README.md next to this file says how to run it.
--
-- This is not a migration, so no other database ever gets it. If it were run on another one anyway, it
-- would stop at test_site.check_database below, and leave nothing behind: it is all one transaction.
begin;

create schema if not exists test_site;
revoke all on schema test_site from public, anon, authenticated, service_role;

-- Which database this is -------------------------------------------------------------------------

-- Every Supabase project has a key of its own, which nobody can read and which stays with it. The seal
-- is a sentence that was locked with the key of the test project. No other database can open it, so
-- the seal is no secret, and copying it does not help.
create or replace function test_site.is_test_database() returns boolean
language plpgsql stable set search_path = '' as $$
begin
  return convert_from(vault._crypto_aead_det_decrypt(
    message    => decode({{seal_secret}}, 'base64'),
    additional => convert_to({{seal_id}}, 'utf8'),
    key_id     => 0,
    context    => 'pgsodium'::bytea,
    nonce      => decode({{seal_nonce}}, 'base64')
  ), 'utf8') = 'This is the ControlPad test site.';
exception when others then
  return false; -- another key
end $$;

/** Made-up people only: these are set aside, and never reach anyone. */
create or replace function test_site.is_made_up(email text, phone text) returns boolean
language sql immutable set search_path = '' as $$
  select (coalesce(email, '') = '' or email ilike '%@example.com')
     and (coalesce(phone, '') = '' or phone ~ '^\+?1[0-9]{3}55501[0-9]{2}$')
$$;

create or replace function test_site.check_database() returns void
language plpgsql set search_path = '' as $$
begin
  if not test_site.is_test_database() then
    raise exception 'This is not the database of the test site. Nothing was changed.';
  end if;
  if exists (select from auth.users u where not test_site.is_made_up(u.email, u.phone))
     or exists (select from public.profiles p where not test_site.is_made_up(p.email, p.phone)) then
    raise exception 'Somebody here has a real email or phone number. Nothing was changed.';
  end if;
end $$;

select test_site.check_database();

-- Nobody spoils it for the next --------------------------------------------------------------------

create table if not exists test_site.shared_logins (id uuid primary key);
truncate test_site.shared_logins;
insert into test_site.shared_logins (id)
select id from (values {{shared_ids}}) as shared (id);

-- The rules below hold for everyone who comes in over the internet. The reset, and whoever looks after
-- this database, sign in to it directly.
create or replace function test_site.is_visitor() returns boolean
language sql stable set search_path = '' as $$ select session_user <> 'postgres' $$;

/** Logins: made-up ones only, and the shared ones stay as they are, except for when they were last used. */
create or replace function test_site.guard_logins() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op <> 'DELETE' then
    if not (test_site.is_made_up(new.email, new.phone) and test_site.is_made_up(new.email_change, new.phone_change)) then
      raise exception 'The test site takes made-up people only.';
    end if;
  end if;
  if tg_op <> 'INSERT' and test_site.is_visitor() and exists (select from test_site.shared_logins where id = old.id) and (
    tg_op = 'DELETE'
    or (new.id, new.email, new.phone, new.encrypted_password, new.banned_until, new.deleted_at)
       is distinct from (old.id, old.email, old.phone, old.encrypted_password, old.banned_until, old.deleted_at)
    -- Notes that a login keeps about itself. They travel with every request, so long ones break the login.
    or new.raw_user_meta_data is distinct from old.raw_user_meta_data
    or coalesce(new.email_change, '') <> '' or coalesce(new.phone_change, '') <> ''
  ) then
    raise exception 'Everyone who tries the test site shares this login, so it stays as it is.';
  end if;
  return case when tg_op = 'DELETE' then old else new end;
end $$;
create or replace trigger guard_logins before insert or update or delete on auth.users
for each row execute function test_site.guard_logins();

/** Only an admin adds people, and those logins are confirmed at once. Someone who signs up is not. */
create or replace function test_site.guard_sign_up() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if test_site.is_visitor() and exists (
    select from auth.users where id = new.id and email_confirmed_at is null and phone_confirmed_at is null
  ) then
    raise exception 'Only an admin can add people.';
  end if;
  return null;
end $$;
drop trigger if exists guard_sign_up on auth.users;
create constraint trigger guard_sign_up after insert on auth.users
deferrable initially deferred for each row execute function test_site.guard_sign_up();

/** Nobody signs out the others who use the same login. Signing out still works on the visitor's own device. */
create or replace function test_site.guard_sessions() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if test_site.is_visitor() and exists (select from test_site.shared_logins where id = old.user_id) then
    return null; -- it stays until the reset
  end if;
  return old;
end $$;
create or replace trigger guard_sessions before delete on auth.sessions
for each row execute function test_site.guard_sessions();

/** Nobody adds a second step, such as a code from their own phone, to a login that everyone uses. */
create or replace function test_site.guard_second_step() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if test_site.is_visitor() and exists (select from test_site.shared_logins where id = new.user_id) then
    raise exception 'Everyone who tries the test site shares this login, so it stays as it is.';
  end if;
  return new;
end $$;
create or replace trigger guard_second_step before insert on auth.mfa_factors
for each row execute function test_site.guard_second_step();

create or replace function test_site.guard_profiles() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if not test_site.is_made_up(new.email, new.phone) then
    raise exception 'The test site takes made-up people only.';
  end if;
  return new;
end $$;
create or replace trigger guard_profiles before insert or update on public.profiles
for each row execute function test_site.guard_profiles();

/** The shared teacher stays a teacher, the shared admin an admin, and the shared parent only a parent. */
create or replace function test_site.guard_staff() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  -- Saving someone who is on the staff already begins as an insert too.
  was public.staff := case when tg_op = 'INSERT' then null else old end;
begin
  if tg_op = 'INSERT' then
    select * into was from public.staff where profile_id = new.profile_id;
  end if;
  if test_site.is_visitor() and exists (select from test_site.shared_logins where id in (was.profile_id, new.profile_id)) and (
    tg_op = 'DELETE'
    or (new.profile_id, new.is_admin, new.is_active) is distinct from (was.profile_id, was.is_admin, was.is_active)
  ) then
    raise exception 'Everyone who tries the test site shares this login, so it stays as it is.';
  end if;
  return case when tg_op = 'DELETE' then old else new end;
end $$;
create or replace trigger guard_staff before insert or update or delete on public.staff
for each row execute function test_site.guard_staff();

/** The shared teacher keeps a class, and the shared parent keeps the children. */
create or replace function test_site.guard_links() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if test_site.is_visitor() and exists (
    select from test_site.shared_logins where id = coalesce(to_jsonb(old) ->> 'teacher_id', to_jsonb(old) ->> 'profile_id')::uuid
  ) then
    raise exception 'Everyone who tries the test site shares this login, so it stays as it is.';
  end if;
  return case when tg_op = 'DELETE' then old else new end;
end $$;
create or replace trigger guard_links before update or delete on public.class_teachers
for each row execute function test_site.guard_links();
create or replace trigger guard_links before update or delete on public.guardians
for each row execute function test_site.guard_links();

-- The reset ----------------------------------------------------------------------------------------

-- The text of supabase/seed.sql, which holds the made-up school.
create table if not exists test_site.school (only_row boolean primary key default true check (only_row), seed text not null);
insert into test_site.school (seed) values ({{seed}})
on conflict (only_row) do update set seed = excluded.seed;

create table if not exists test_site.resets (finished_at timestamptz primary key default clock_timestamp());

/** Nothing is ever sent from here. The sender is not deployed, and its schedule (migration 0004) goes. */
/** Neither messages nor texts. */
create or replace function test_site.stop_sender() returns void
language sql set search_path = '' as $$
  select cron.unschedule(jobid) from cron.job where jobname in ('send-messages', 'send-texts');
$$;

create or replace function test_site.reset() returns void
language plpgsql set search_path = '' as $$
declare
  everything text;
begin
  perform test_site.check_database();

  select string_agg(format('%I.%I', schemaname, tablename), ', ') into everything
  from pg_catalog.pg_tables where schemaname = 'public';
  execute 'truncate ' || everything || ' restart identity';
  delete from auth.users where true;
  delete from auth.audit_log_entries where true; -- it has the names and emails of everyone who was added

  execute (select seed from test_site.school);

  -- Everyone may know this password: it is in the page that every visitor loads.
  update auth.users set encrypted_password = extensions.crypt({{password}}, extensions.gen_salt('bf'))
  where id in (select id from test_site.shared_logins);

  perform test_site.stop_sender();
  insert into test_site.resets default values;
  delete from test_site.resets where finished_at < now() - interval '30 days';
end $$;

revoke all on all functions in schema test_site from public, anon, authenticated, service_role;
revoke all on all tables in schema test_site from public, anon, authenticated, service_role;

-- 4 am in New York, or 3 am in winter.
select cron.schedule('reset-test-site', '0 8 * * *', 'select test_site.reset()');
select test_site.stop_sender();

commit;
