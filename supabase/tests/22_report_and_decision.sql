-- A parent corrects a report at the very moment that an admin decides about it. What is excused must be what the
-- admin saw. And an admin changes the decision while the sender picks up the message about it: the new one still goes out. As in 07_two_senders, this opens two more connections, saves made-up rows, and removes them again.
begin;
set local client_min_messages = warning;
create extension if not exists dblink with schema extensions;
select plan(17);

create function pg_temp.id(name text) returns uuid language sql immutable as $$ select md5('report and decision ' || name)::uuid $$;
create function pg_temp.connect(name text) returns text language sql as $$
  select dblink_connect(name, format('host=%s port=%s dbname=%s user=postgres password=postgres',
    host(inet_server_addr()), inet_server_port(), current_database()));
$$;
create function pg_temp.clean_up() returns text language sql as $$
  select dblink_exec('admin', $sql$
    do $do$ begin
      delete from public.students where full_name = 'Report and decision';
      delete from public.classes where name = 'Report and decision';
      delete from auth.users where email like 'report-and-decision-%@test.example';
      delete from public.school_settings where school_name = 'Report and decision';
    end $do$
  $sql$);
$$;
create function pg_temp.sign_in(name text) returns text language sql as $$
  select dblink_exec(name, format('do $do$ begin perform set_config(''request.jwt.claims'', %L, false); end $do$', json_build_object('sub', pg_temp.id(name), 'role', 'authenticated')))
      || dblink_exec(name, 'set role authenticated');
$$;
create function pg_temp.report() returns text language sql as $$
  select format('%s to %s, %s, %s', first_day - private.school_today(), last_day - private.school_today(), reason, status) from public.absence_reports where id = pg_temp.id('report');
$$;

select pg_temp.connect('admin');
select pg_temp.connect('parent');
select dblink_exec('parent', $$ set lock_timeout = '5s' $$);
select pg_temp.clean_up();
select dblink_exec('admin', format($sql$
  do $do$ begin
    insert into public.school_settings (school_name, time_zone) values ('Report and decision', 'America/New_York') on conflict do nothing;
    insert into auth.users (id, email) values (%1$L, 'report-and-decision-admin@test.example'), (%2$L, 'report-and-decision-parent@test.example');
    insert into public.profiles (id, full_name, email) values (%1$L, 'Test Admin', 'report-and-decision-admin@test.example'), (%2$L, 'Test Parent', 'report-and-decision-parent@test.example');
    insert into public.staff (profile_id, display_name, is_admin) values (%1$L, 'Test Admin', true);
    insert into public.classes (id, name) values (%3$L, 'Report and decision');
    insert into public.students (id, full_name, class_id) values (%3$L, 'Report and decision', %3$L);
    insert into public.guardians (profile_id, student_id) values (%2$L, %3$L);
  end $do$
$sql$, pg_temp.id('admin'), pg_temp.id('parent'), pg_temp.id('student')));
select pg_temp.sign_in('admin');
select pg_temp.sign_in('parent');
create function pg_temp.sends(last_in integer, why text) returns text language sql as $$
  select format('select public.report_absence(%L, %L, %L, %L, %L)', pg_temp.id('report'), pg_temp.id('student'), private.school_today(), private.school_today() + last_in, why);
$$;
create function pg_temp.decides(seen text, answer text) returns text language sql as $$
  select format('select public.decide_absence(%L, %L, %L)', pg_temp.id('report'), seen, answer);
$$;

select is((select count(*) from dblink('parent', pg_temp.sends(0, 'Fever')) as t(nothing text)), 1::bigint, 'a parent reports a fever for today');
select is(pg_temp.report(), '0 to 0, Fever, waiting', 'and it waits');

-- The admin is just excusing it, and has not finished.
select dblink_exec('admin', 'begin');
select is((select count(*) from dblink('admin', pg_temp.decides('waiting', 'excused')) as t(nothing text)), 1::bigint, 'an admin excuses it');
select is(dblink_send_query('parent', pg_temp.sends(39, 'Travelling')), 1, 'while the parent sends a correction');
select pg_sleep(0.5);
select is(dblink_is_busy('parent'), 1, 'which waits for the decision');
select dblink_exec('admin', 'commit');
select is((select count(*) from dblink_get_result('parent', false) as t(nothing text)), 0::bigint, 'then it is refused');
select matches(dblink_error_message('parent'), 'The school has decided already', 'because the school has decided');
select count(*) from dblink_get_result('parent', false) as t(nothing text);   -- frees the connection
select is(pg_temp.report(), '0 to 0, Fever, excused', 'and only the fever is excused');

-- The sender is just picking up the message about it. It is due only inside the sender's own transaction, so that the
-- real sender cannot take it first.
select dblink_exec('parent', 'reset role');
select dblink_exec('parent', 'begin');
select dblink_exec('parent', format('update public.messages set send_after = ''2000-01-01'' where report_id = %L', pg_temp.id('report')));
create function pg_temp.picks_up(how_many integer) returns text language sql as $$
  select string_agg(t.title, ', ') from dblink('parent', format('select title from public.claim_due_messages(%s) where report_id = %L', how_many, pg_temp.id('report'))) as t(title text);
$$;
create function pg_temp.queued() returns text language sql as $$
  select string_agg(format('%s, %s tries, due %s', title, attempts, case when send_after > now() then 'later' else 'now' end), '; ') from public.messages where report_id = pg_temp.id('report');
$$;
select is(pg_temp.picks_up(1), 'Report and decision: absence excused', 'the sender picks up "excused"');
select is(dblink_send_query('admin', pg_temp.decides('excused', 'not_excused')), 1, 'while an admin changes it');
select pg_sleep(0.5);
select is(dblink_is_busy('admin'), 1, 'which waits until the sender has it');
select dblink_exec('parent', 'commit');
select is((select count(*) from dblink_get_result('admin') as t(nothing text)), 1::bigint, 'then it is saved');
select is((select count(*) from dblink_get_result('admin') as t(nothing text)), 0::bigint, 'and the connection is free again');
select is(pg_temp.queued(), 'Report and decision: absence not excused, 0 tries, due later', 'the new decision is queued, and waits two minutes');

-- The other way round: the admin is just changing it, and the sender comes by.
select dblink_exec('parent', format('update public.messages set send_after = ''2000-01-01'' where report_id = %L', pg_temp.id('report')));
select dblink_exec('admin', 'begin');
select is((select count(*) from dblink('admin', pg_temp.decides('not_excused', 'excused')) as t(nothing text)), 1::bigint, 'an admin is changing it back');
select is(pg_temp.picks_up(1), null, 'the sender passes over the old message');
select dblink_exec('admin', 'commit');

select dblink_exec('admin', 'reset role');
select pg_temp.clean_up();
select is((select count(*) from public.students where full_name = 'Report and decision') + (select count(*) from auth.users where email like 'report-and-decision-%'), 0::bigint, 'the made-up rows are gone again');
select dblink_disconnect('admin');
select dblink_disconnect('parent');

select * from finish();
rollback;
