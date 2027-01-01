-- Two senders of texts at the same moment, and a STOP that comes in just then. Nobody gets the same text twice, and a
-- STOP that came first always counts.
--
-- As in 07_two_senders.sql this needs more connections, which only see rows that were really saved. So it saves its own
-- made-up rows, and removes them at the end, and at the start in case an earlier run was cut short. Meanwhile texting is
-- on in this local database, with its schedule stopped, and nothing here sends anything.
begin;
set local client_min_messages = warning;
create extension if not exists dblink with schema extensions;
select plan(14);

create function pg_temp.connect(name text) returns text language sql as $$
  select dblink_connect(name, format('host=%s port=%s dbname=%s user=postgres password=postgres',
    host(inet_server_addr()), inet_server_port(), current_database()));
$$;
create function pg_temp.clean_up() returns text language sql as $$
  select dblink_exec('one', $sql$
    do $do$ begin
      update private.texting set is_on = false, contact = null;
      delete from public.text_stops where phone = '+14135550161';
      delete from public.students where full_name = 'Two senders of texts';
      delete from public.classes where name = 'Two senders of texts';
      delete from auth.users where email = 'two-text-senders@test.example';
      delete from public.text_wordings where version = 'Two senders of texts';
      delete from public.school_settings where school_name = 'Two senders of texts';
    end $do$
  $sql$);
$$;
-- What a sender asks at noon. It takes everything, and only the made-up parent is counted.
create function pg_temp.claim() returns text language sql as $$
  select $sql$ select count(*) from public.claim_due_texts(100, (private.school_today() + time '12:00') at time zone (select time_zone from public.school_settings))
    where phone = '+14135550161' $sql$;
$$;
create function pg_temp.claimed(name text) returns bigint language sql as $$
  select n from dblink(name, pg_temp.claim()) as t(n bigint);
$$;
-- The answer to something that was sent without waiting for it.
create function pg_temp.answer(name text) returns bigint language plpgsql as $$
declare found bigint;
begin
  select n into found from dblink_get_result(name) as t(n bigint);
  perform from dblink_get_result(name) as t(n bigint);
  return found;
end $$;
-- As if it had never been tried.
create function pg_temp.due() returns text language sql as $$
  select dblink_exec('one', $sql$ update public.texts set attempts = 0, send_after = '2001-01-01', last_error = null
    where agreement_id = 'dddddddd-0000-4000-8000-000000000001' $sql$);
$$;
create function pg_temp.attempts() returns integer language sql as $$
  select n from dblink('one', $sql$ select attempts from public.texts where agreement_id = 'dddddddd-0000-4000-8000-000000000001' $sql$) as t(n integer);
$$;

select pg_temp.connect('one');
select pg_temp.connect('two');
select dblink_exec('one', $$ set lock_timeout = '5s' $$);
select dblink_exec('two', $$ set lock_timeout = '5s' $$);
select dblink_exec('one', $$ do $do$ begin perform cron.alter_job(jobid, active := false) from cron.job; end $do$ $$);
select pg_temp.clean_up();
select dblink_exec('one', $sql$
  do $do$
  declare parent uuid := gen_random_uuid(); class uuid := gen_random_uuid(); child uuid := gen_random_uuid();
  begin
    insert into public.school_settings (school_name, time_zone) values ('Two senders of texts', 'America/New_York') on conflict do nothing;
    insert into auth.users (id, email) values (parent, 'two-text-senders@test.example');
    insert into public.profiles (id, full_name, email, phone) values (parent, 'Two senders of texts', 'two-text-senders@test.example', '+14135550161');
    insert into public.classes (id, name) values (class, 'Two senders of texts');
    insert into public.students (id, full_name, class_id) values (child, 'Two senders of texts', class);
    insert into public.guardians (profile_id, student_id) values (parent, child);
    insert into public.text_wordings (version, words) values ('Two senders of texts', 'Yes, text me.');
    insert into public.text_agreements (id, profile_id, phone, agreed_on, how, wording)
      values ('dddddddd-0000-4000-8000-000000000001', parent, '+14135550161', '2026-01-05', 'later_form', 'Two senders of texts');
    insert into public.texts (agreement_id, kind, send_after) values ('dddddddd-0000-4000-8000-000000000001', 'confirmation', '2001-01-01');
    update private.texting set is_on = true, contact = 'office@school.example';
  end $do$
$sql$);

-- Two at once.
select dblink_exec('one', 'begin');
select is(pg_temp.claimed('one'), 1::bigint, 'the first sender takes the text');
select is(dblink_send_query('two', pg_temp.claim()), 1, 'and before that is saved, the second one asks');
select pg_sleep(0.5);
select is(dblink_is_busy('two'), 0, 'it does not wait for the first');
select dblink_exec('one', 'commit');
select is(pg_temp.answer('two'), 0::bigint, 'and does not get the same text');
select is(pg_temp.attempts(), 1, 'so it was tried once');
select is(pg_temp.claimed('two'), 0::bigint, 'nor does it get it a moment later');

-- A STOP that has come in, and is not saved yet.
select pg_temp.due();
select dblink_exec('two', 'begin');
select is((select count(*) from dblink('two', $$ select school_name from public.text_reply('+14135550161', 'stop') $$) as t(name text)), 1::bigint, 'a STOP comes in');
select is(dblink_send_query('one', pg_temp.claim()), 1, 'and a sender asks before it is saved');
select pg_sleep(0.5);
select is(dblink_is_busy('one'), 0, 'it does not wait');
select dblink_exec('two', 'commit');
select is(pg_temp.answer('one'), 0::bigint, 'and leaves that parent alone');

-- The other way round: the sender was first, by a moment.
select dblink_exec('one', $$ do $do$ begin
  delete from public.text_stops where phone = '+14135550161';
  update public.text_agreements set ended_at = null, ended_by = null where id = 'dddddddd-0000-4000-8000-000000000001';
end $do$ $$);
select pg_temp.due();
select dblink_exec('one', 'begin');
select is(pg_temp.claimed('one'), 1::bigint, 'a sender takes the text');
select is(dblink_send_query('two', $$ select count(*) from public.text_reply('+14135550161', 'stop') $$), 1, 'and a STOP comes in right after');
select pg_sleep(0.3);
select dblink_exec('one', 'commit');
select pg_temp.answer('two');
select is((select by from dblink('one', $$ select ended_by from public.text_agreements where id = 'dddddddd-0000-4000-8000-000000000001' $$) as t(by text)), 'stop',
  'the STOP is not lost');

select pg_temp.clean_up();
select dblink_exec('one', $$ do $do$ begin perform cron.alter_job(jobid, active := true) from cron.job; end $do$ $$);
select ok((select not t.is_on from dblink('one', 'select is_on from private.texting') as t(is_on boolean)), 'texting is off again');
select dblink_disconnect('one');
select dblink_disconnect('two');

select * from finish();
rollback;
