-- Section 10: "Two senders running at once never pick up the same message", and undoing an alert at
-- the very moment it is being picked up.
--
-- One connection cannot run at the same time as itself, so this test opens two more. They can only
-- see rows that were really saved, so this is the one test that saves its made-up rows. It removes
-- them at the end, and at the start in case an earlier run was cut short. It signs in with the fixed
-- password of a local database, so it cannot run against a real one. While it runs, the schedule of
-- the real sender is paused, because that would pick these messages up as well.
begin;
set local client_min_messages = warning;
create extension if not exists dblink with schema extensions;
select plan(13);

create function pg_temp.connect(name text) returns text language sql as $$
  select dblink_connect(name, format('host=%s port=%s dbname=%s user=postgres password=postgres',
    host(inet_server_addr()), inet_server_port(), current_database()));
$$;
create function pg_temp.clean_up() returns text language sql as $$
  select dblink_exec('sender_1', $sql$
    do $do$ begin
      delete from public.students where full_name like 'Two senders %';
      delete from public.classes where name = 'Two senders';
      delete from auth.users where email = 'two-senders@test.example';
      delete from public.school_settings where school_name = 'Two senders';
    end $do$
  $sql$);
$$;
-- The students whose messages a connection has just picked up.
create function pg_temp.pick_up(name text, how_many integer) returns text[] language sql as $$
  select array_agg(student order by student) from dblink(name, format($sql$
    select s.full_name from public.claim_due_messages(%s) m join public.students s on s.id = m.student_id
    where s.full_name like 'Two senders %%'
  $sql$, how_many)) as t(student text);
$$;

select pg_temp.connect('sender_1');
select pg_temp.connect('sender_2');
select dblink_exec('sender_2', $$ set lock_timeout = '5s' $$);
select pg_temp.clean_up();
select dblink_exec('sender_1', $$ do $do$ begin perform cron.alter_job(jobid, active := false) from cron.job where jobname = 'send-messages'; end $do$ $$);

-- Four alerts, due so long ago that they come before anything else in the queue.
select dblink_exec('sender_1', $sql$
  do $do$
  declare parent uuid := gen_random_uuid(); class uuid := gen_random_uuid();
  begin
    insert into public.school_settings (school_name, time_zone) values ('Two senders', 'America/New_York')
      on conflict do nothing;
    insert into auth.users (id, email) values (parent, 'two-senders@test.example');
    insert into public.profiles (id, full_name, email) values (parent, 'Two senders', 'two-senders@test.example');
    insert into public.classes (id, name) values (class, 'Two senders');
    insert into public.students (full_name, class_id)
      select 'Two senders ' || n, class from generate_series(1, 4) n;
    insert into public.guardians (profile_id, student_id)
      select parent, id from public.students where class_id = class;
    insert into public.attendance (student_id, day, status)
      select id, private.school_today(), 'absent' from public.students where class_id = class;
    -- The notices for admins are not part of this test.
    delete from public.messages m using public.students s
      where s.id = m.student_id and s.class_id = class and m.kind = 'absence_review';
    update public.messages m set send_after = '2000-01-01'::timestamptz + right(s.full_name, 1)::integer * interval '1 day'
      from public.students s where s.id = m.student_id and s.class_id = class;
  end $do$
$sql$);
select is((select count(*) from public.messages m join public.students s on s.id = m.student_id
  where s.full_name like 'Two senders %'), 4::bigint, 'four messages are waiting');

-- However the database chooses to look for them, one sender must not take more than it asks for. This is the way
-- it chooses when it knows that the table is nearly empty.
select dblink_exec('sender_1', 'analyze public.messages');
select dblink_exec('sender_1', 'set enable_hashjoin = off; set enable_mergejoin = off; set enable_material = off; set enable_sort = off; set enable_hashagg = off');

-- Both senders are in the middle of their work: neither has finished.
select dblink_exec('sender_1', 'begin');
select dblink_exec('sender_2', 'begin');
select is(pg_temp.pick_up('sender_1', 2), array['Two senders 1', 'Two senders 2'],
  'the first sender picks up two messages');
select is(pg_temp.pick_up('sender_2', 100000), array['Two senders 3', 'Two senders 4'],
  'a second sender at the same moment gets the other two, without waiting');
select dblink_exec('sender_2', 'rollback');
select dblink_exec('sender_1', 'rollback');

-- Now a teacher undoes an absence at the very moment that the sender picks up its alert.
select dblink_exec('sender_1', 'begin');
select is(pg_temp.pick_up('sender_1', 1), array['Two senders 1'], 'the sender is picking up one alert');
select is(dblink_send_query('sender_2', $$
  update public.attendance set status = 'present'
  where student_id = (select id from public.students where full_name = 'Two senders 1') returning 'saved'
$$), 1, 'a teacher undoes that absence');
select pg_sleep(0.5);
select is(dblink_is_busy('sender_2'), 1, 'the correction waits until the sender has the alert');
select dblink_exec('sender_1', 'commit');
select is((select t.answer from dblink_get_result('sender_2') as t(answer text)), 'saved', 'then it is saved');
select is((select count(*) from dblink_get_result('sender_2') as t(answer text)), 0::bigint, 'and the connection is free again');
select results_eq($$
  select m.kind::text, m.attempts::integer, m.send_after = 'infinity' from public.messages m
  join public.students s on s.id = m.student_id where s.full_name = 'Two senders 1' order by m.id
$$, $$ values ('absence', 1, true), ('absence_correction', 0, false) $$,
  'the alert is never tried again, and the correction is queued');

-- The other way round: the absence is undone first, so there is nothing left to send.
select dblink_exec('sender_1', $$
  update public.attendance set status = 'present'
  where student_id = (select id from public.students where full_name = 'Two senders 2')
$$);
select is((select count(*) from public.messages m join public.students s on s.id = m.student_id
  where s.full_name = 'Two senders 2'), 0::bigint, 'an alert that was undone first is simply gone');

select pg_temp.clean_up();
select is((select count(*) from public.students where full_name like 'Two senders %'), 0::bigint,
  'the made-up students are gone again');
select is((select count(*) from auth.users where email = 'two-senders@test.example'), 0::bigint,
  'the made-up login is gone again');
select dblink_exec('sender_1', $$ do $do$ begin perform cron.alter_job(jobid, active := true) from cron.job where jobname = 'send-messages'; end $do$ $$);
select ok((select t.active from dblink('sender_1', $$ select active from cron.job where jobname = 'send-messages' $$) as t(active boolean)),
  'the schedule runs again');
select dblink_disconnect('sender_1');
select dblink_disconnect('sender_2');

select * from finish();
rollback;
