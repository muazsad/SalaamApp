-- The admin's daily summary (section 16 of the spec, migration 0011): what is still to be entered today, and who
-- is told.
begin;
\ir helpers.psql
select plan(27);

select pg_temp.be_owner();
update public.school_settings set school_days = '{1,2,3,4,5,6,7}';
delete from public.school_breaks;
delete from public.recitations where day = private.school_today();
delete from public.attendance where day = private.school_today();

create function pg_temp.try_as(name text, command text) returns text language plpgsql as $$
begin
  perform pg_temp.sign_in(name);
  execute command;
  return 'fine';
exception when others then
  return sqlstate;
end $$;

/** What an admin is told about one class: "Test Teacher A: 2 without attendance, no lesson: Maryam, Yusuf". */
create function pg_temp.told(which text) returns text language plpgsql as $$
declare
  answer text;
begin
  perform pg_temp.sign_in('admin');
  select format('%s: %s without attendance, no lesson: %s', array_to_string(p.teachers, ', '), p.no_attendance, array_to_string(p.no_lesson, ', '))
  into answer from public.class_progress() p where p.class_id = pg_temp.id(which);
  perform pg_temp.be_owner();
  return coalesce(answer, 'nothing');
end $$;
create function pg_temp.mark(student text, how public.attendance_status, days_ago integer default 0) returns void language sql security definer as $$
  insert into public.attendance (student_id, day, status) values (pg_temp.id(student), private.school_today() - days_ago, how)
  on conflict (student_id, day) do update set status = excluded.status;
$$;
create function pg_temp.heard(student text, which public.recitation_kind, days_ago integer default 0) returns void language sql security definer as $$
  insert into public.recitations (student_id, day, kind, juz, quarters, result) values (pg_temp.id(student), private.school_today() - days_ago, which, 2, '{1}', 'good');
$$;

-- Who is told -----------------------------------------------------------------------
select is(pg_temp.try_as(name, 'select * from public.class_progress()'), answer, name || ': ' || answer)
from (values ('admin', 'fine'), ('teacher_a', '42501'), ('mother', '42501'), ('former_admin', '42501')) as asks (name, answer);
select pg_temp.sign_out();
select throws_ok('select * from public.class_progress()', '42501', null, 'signed out, nobody asks');
select pg_temp.be_owner();
select ok(not has_function_privilege('authenticated', 'private.is_school_day(date)', 'execute'), 'whether it is a school day is not for the app to ask');

-- What is missing --------------------------------------------------------------------
select is(pg_temp.told('class_a'), 'Test Teacher A: 2 without attendance, no lesson: Maryam, Yusuf', 'in the morning everything is missing');
select is(pg_temp.told('class_b'), 'Test Teacher B: 1 without attendance, no lesson: Dawud', 'for each class');
select pg_temp.mark('yusuf', 'present');
select is(pg_temp.told('class_a'), 'Test Teacher A: 1 without attendance, no lesson: Maryam, Yusuf', 'a student who is here still needs a lesson');
select pg_temp.mark('yusuf', 'late');
select is(pg_temp.told('class_a'), 'Test Teacher A: 1 without attendance, no lesson: Maryam, Yusuf', 'also when they came late');
select pg_temp.mark('yusuf', 'absent');
select is(pg_temp.told('class_a'), 'Test Teacher A: 1 without attendance, no lesson: Maryam', 'one who is absent does not');
select pg_temp.mark('yusuf', 'excused');
select is(pg_temp.told('class_a'), 'Test Teacher A: 1 without attendance, no lesson: Maryam', 'nor one who is excused');
select pg_temp.heard('maryam', 'dhor');
select is(pg_temp.told('class_a'), 'Test Teacher A: 1 without attendance, no lesson: ', 'one part of a lesson is enough');
select pg_temp.mark('maryam', 'present');
select is(pg_temp.told('class_a'), 'Test Teacher A: 0 without attendance, no lesson: ', 'a class that is done is still in the answer');
select pg_temp.heard('dawud', 'dhor', 1), pg_temp.mark('dawud', 'present', 1);
select is(pg_temp.told('class_b'), 'Test Teacher B: 1 without attendance, no lesson: Dawud', 'yesterday does not count for today');
delete from public.student_setup where student_id = pg_temp.id('dawud');
select is(pg_temp.told('class_b'), 'Test Teacher B: 1 without attendance, no lesson: ', 'without a set-up nothing can be recorded, so nothing is missing');

-- Teachers ------------------------------------------------------------------------------
insert into public.class_teachers values (pg_temp.id('class_b'), pg_temp.id('teacher_a'));
select is(pg_temp.told('class_b'), 'Test Teacher A, Test Teacher B: 1 without attendance, no lesson: ', 'every teacher of the class is named');
update public.staff set is_active = false where profile_id = pg_temp.id('teacher_b');
select is(pg_temp.told('class_b'), 'Test Teacher A: 1 without attendance, no lesson: ', 'but not one who no longer works here');
delete from public.class_teachers where class_id = pg_temp.id('class_b');
select is(pg_temp.told('class_b'), ': 1 without attendance, no lesson: ', 'a class without a teacher is there as well');

-- Students who left, and days without school ------------------------------------------------
update public.students set left_on = private.school_today() + 1 where id = pg_temp.id('dawud');
select is(pg_temp.told('class_b'), ': 1 without attendance, no lesson: ', 'a student who leaves tomorrow is still here');
update public.students set left_on = private.school_today() where id = pg_temp.id('dawud');
select is(pg_temp.told('class_b'), 'nothing', 'a class without students has nothing to enter');
insert into public.school_breaks (id, name, starts_on, ends_on) values (pg_temp.id('break'), 'Test', private.school_today() + 1, private.school_today() + 3);
select isnt(pg_temp.told('class_a'), 'nothing', 'the day before a break is a school day');
update public.school_breaks set starts_on = private.school_today() - 3, ends_on = private.school_today();
select is(pg_temp.told('class_a'), 'nothing', 'its last day is not');
update public.school_breaks set ends_on = private.school_today() - 1;
select isnt(pg_temp.told('class_a'), 'nothing', 'the day after is');
update public.school_settings set school_days = array_remove('{1,2,3,4,5,6,7}'::smallint[], extract(isodow from private.school_today())::smallint);
select is(pg_temp.told('class_a'), 'nothing', 'nor is a day of the week without school');
update public.school_settings set school_days = array[extract(isodow from private.school_today())]::smallint[];
select isnt(pg_temp.told('class_a'), 'nothing', 'the other days of the week do not matter');

-- A number, so that a test that never ran would show
select pg_temp.sign_in('admin');
select cmp_ok((select count(*) from public.class_progress()), '>=', 1::bigint, 'the rest of the school is there as well');

select * from finish();
rollback;
