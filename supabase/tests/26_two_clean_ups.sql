-- Two clean-ups at once, and one beside a sender: none of them waits, and nothing is lost.
--
-- As in 07_two_senders.sql this needs more connections, which only see rows that were really saved. So it saves its own
-- made-up rows, and removes them at the end, and at the start in case an earlier run was cut short.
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
      delete from public.students where full_name = 'Two clean-ups';
      delete from public.classes where name = 'Two clean-ups';
      delete from auth.users where email = 'two-clean-ups@test.example';
      delete from public.school_settings where school_name = 'Two clean-ups';
    end $do$
  $sql$);
$$;
-- Runs it on that connection, and says how many it took. The made-up rows are the oldest, so they come first. The clock is
-- 20 days ahead, which takes nothing that a test before this one left behind.
create function pg_temp.forget(name text, how_many integer) returns integer language sql as $$
  select n from dblink(name, format($sql$ select private.forget_old_messages(now() + interval '20 days', %s) $sql$, how_many)) as t(n integer);
$$;
create function pg_temp.how_many(name text, filter text default 'true') returns bigint language sql as $$
  select n from dblink(name, format($sql$
    select count(*) from public.messages m join public.students s on s.id = m.student_id where s.full_name = 'Two clean-ups' and %s
  $sql$, filter)) as t(n bigint);
$$;

select pg_temp.connect('one');
select pg_temp.connect('two');
select dblink_exec('one', $$ set lock_timeout = '2s' $$);
select dblink_exec('two', $$ set lock_timeout = '2s' $$);
select pg_temp.clean_up();
select dblink_exec('one', $$ do $do$ begin perform cron.alter_job(jobid, active := false) from cron.job; end $do$ $$);

-- Four that were sent long ago, and one that is waiting.
select dblink_exec('one', $sql$
  do $do$
  declare parent uuid := gen_random_uuid(); class uuid := gen_random_uuid(); child uuid := gen_random_uuid();
  begin
    insert into public.school_settings (school_name, time_zone) values ('Two clean-ups', 'America/New_York') on conflict do nothing;
    insert into auth.users (id, email) values (parent, 'two-clean-ups@test.example');
    insert into public.profiles (id, full_name, email) values (parent, 'Two clean-ups', 'two-clean-ups@test.example');
    insert into public.classes (id, name) values (class, 'Two clean-ups');
    insert into public.students (id, full_name, class_id) values (child, 'Two clean-ups', class);
    insert into public.messages (profile_id, student_id, day, kind, title, body, sent_at, attempts, changed_at)
      select parent, child, '2001-01-01'::date + n, 'daily_record', 'Test', 'Test', '2001-01-01', 1, '2001-01-01' from generate_series(1, 4) n;
    insert into public.messages (profile_id, student_id, day, kind, title, body, send_after, changed_at)
      values (parent, child, '2001-02-01', 'daily_record', 'Test', 'Test', '2001-01-01', '2001-01-01');
  end $do$
$sql$);
select is(pg_temp.how_many('one'), 5::bigint, 'four old messages, and one that is waiting');

select dblink_exec('one', 'begin');
select dblink_exec('two', 'begin');
select is(pg_temp.forget('one', 2), 2, 'the first takes two');
select is(pg_temp.forget('two', 2), 2, 'the second, at the same moment, takes the other two, without waiting');
select dblink_exec('two', 'rollback');
select dblink_exec('one', 'commit');
select is(pg_temp.how_many('one'), 3::bigint, 'one that was cut off leaves its two for the next');

-- Beside a sender.
select dblink_exec('one', 'begin');
select is(pg_temp.forget('one', 1), 1, 'while old messages are being taken away');
select is((select n from dblink('two', $$ select count(*) from public.claim_due_messages(1) m join public.students s on s.id = m.student_id
  where s.full_name = 'Two clean-ups' $$) as t(n bigint)), 1::bigint, 'the sender picks up what is due, without waiting');
select dblink_exec('one', 'commit');

select dblink_exec('two', 'begin');
select dblink_exec('two', $$ update public.messages set last_error = 'not_delivered' where sent_at = '2001-01-01' $$);
select is(pg_temp.forget('one', 100000), 0, 'an old message that the sender is writing to is left alone, without waiting');
select dblink_exec('two', 'commit');
select is(pg_temp.how_many('one', $$ last_error = 'not_delivered' $$), 1::bigint, 'and what the sender wrote is there');
select is(pg_temp.how_many('one', 'sent_at is null'), 1::bigint, 'the waiting one is still there');

-- Someone deletes their account while their messages are being taken away.
select dblink_exec('one', $$ do $do$ begin
  alter table public.messages disable trigger note_change;
  update public.messages set changed_at = '2001-01-01' where sent_at = '2001-01-01';
  alter table public.messages enable trigger note_change;
end $do$ $$);
select dblink_exec('one', 'begin');
select is(pg_temp.forget('one', 100000), 1, 'the last old one is being taken away');
select is(dblink_send_query('two', $$ delete from auth.users where email = 'two-clean-ups@test.example' returning 'deleted' $$), 1,
  'and the parent deletes their account');
select pg_sleep(0.3);
select dblink_exec('one', 'commit');
select is((select t.answer from dblink_get_result('two') as t(answer text)), 'deleted', 'both work');
select count(*) from dblink_get_result('two') as t(answer text);
select is(pg_temp.how_many('one'), 0::bigint, 'nothing of theirs is left');

select pg_temp.clean_up();
select dblink_exec('one', $$ do $do$ begin perform cron.alter_job(jobid, active := true) from cron.job; end $do$ $$);
select ok((select t.active from dblink('one', 'select bool_and(active) from cron.job') as t(active boolean)), 'the schedules run again');
select dblink_disconnect('one');
select dblink_disconnect('two');

select * from finish();
rollback;
