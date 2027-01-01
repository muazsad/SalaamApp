-- Looks whether the school's own database is set up as docs/pilot/setup.md says. It only reads, and shows no names but
-- the school's. One statement, because `supabase db query` takes no more than one:
--   npx supabase db query --read-only --remote=PROJECT -f supabase/real/check.sql
with
  logins as (select email, phone, encrypted_password from auth.users),
  found (n, what, ok, details) as (
    select 1, 'The access rules are on for every table',
      not exists (select from pg_class where relnamespace = 'public'::regnamespace and relkind = 'r' and not relrowsecurity),
      (select count(*) || ' tables' from pg_class where relnamespace = 'public'::regnamespace and relkind = 'r')
    union all
    select 2, 'There is no made-up data',
      not exists (select from logins where email like '%@example.com' or phone ~ '^1[0-9]{3}55501[0-9]{2}$') and to_regnamespace('test_site') is null,
      (select count(*) filter (where email like '%@example.com') || ' made-up emails' from logins)
    union all
    select 3, 'The school has its settings',
      exists (select from public.school_settings),
      (select school_name || ', ' || time_zone from public.school_settings)
    union all
    select 4, 'There is an admin who can sign in',
      exists (select from public.staff s join public.profiles p on p.id = s.profile_id where s.is_admin and s.is_active and p.email is not null),
      (select count(*) filter (where is_admin and is_active) || ' active' from public.staff)
    union all
    select 5, 'Nobody has a password',
      not exists (select from logins where coalesce(encrypted_password, '') <> ''),
      (select count(*) || ' logins' from logins)
    union all
    select 6, 'The nightly and hourly clean-ups are planned',
      (select count(*) = 3 from cron.job where active and jobname in ('forget-old-messages', 'forget-old-sign-ins', 'forget-old-runs')),
      (select 'old messages last looked at ' || to_char(finished_at at time zone 'UTC', 'DD Mon HH24:MI "UTC"') from private.clean_up)
    union all
    select 7, 'The app is open to the school',
      has_schema_privilege('authenticated', 'public', 'usage'),
      case when has_schema_privilege('authenticated', 'public', 'usage') then 'open' else 'closed for everyone' end
  )
select case when ok then 'yes' else 'NO' end as "as it should be", what as "what", coalesce(details, 'none') as "found" from found
union all
-- Neither right nor wrong: off is right for a trial in the browser.
select 'look', 'Messages to phones', case when (select count(*) = 2 from vault.secrets where name in ('project_url', 'cron_key')) then 'on' else 'off' end;
