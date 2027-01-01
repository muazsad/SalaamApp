-- The database decides what day it is, not the phone (migration 0007).
begin;
\ir helpers.psql
select plan(10);

select pg_temp.sign_in('teacher_a');
select is(public.server_time(), now(), 'someone who is signed in can ask for the time');

create function pg_temp.mark(day date) returns text language sql as $$
  select format('insert into public.attendance (student_id, day, status) values (%L, %L, ''absent'')', pg_temp.id('yusuf'), day);
$$;
select throws_ok(pg_temp.mark(private.school_today() + 1), '22023', null, 'no attendance for tomorrow');
select lives_ok(pg_temp.mark(private.school_today() - 1), 'attendance for yesterday');
select throws_ok(
  format('update public.attendance set day = %L where student_id = %L and day = %L', private.school_today() + 1, pg_temp.id('yusuf'), private.school_today() - 1),
  '22023', null, 'attendance cannot be moved to tomorrow');
select throws_ok(
  format($$ insert into public.recitations (student_id, day, kind, juz, quarters, result) values (%L, %L, 'dhor', 2, '{1}', 'good') $$, pg_temp.id('yusuf'), private.school_today() + 1),
  '22023', null, 'no lesson for tomorrow, also without save_recitation');
select lives_ok(
  format($$ insert into public.recitations (student_id, day, kind, juz, quarters, result) values (%L, %L, 'dhor', 2, '{1}', 'good') $$, pg_temp.id('yusuf'), private.school_today()),
  'a lesson for today');

select pg_temp.sign_in('admin');
select throws_ok(pg_temp.mark(private.school_today() + 1), '22023', null, 'not for an admin either');

select pg_temp.be_owner();
select ok(not has_function_privilege('anon', 'public.server_time()', 'execute'), 'someone signed out cannot ask for the time');
select ok(has_function_privilege('authenticated', 'public.server_time()', 'execute'), 'only someone signed in can');
select ok(not has_function_privilege('authenticated', 'private.not_in_the_future()', 'execute'), 'the rule cannot be called by itself');

select * from finish();
rollback;
