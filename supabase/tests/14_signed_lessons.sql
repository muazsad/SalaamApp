-- What people send carries their own name, and is complete (migration 0008).
begin;
\ir helpers.psql
select plan(31);

-- Lessons ----------------------------------------------------------------------
select pg_temp.be_owner();
insert into public.class_teachers (class_id, teacher_id) values (pg_temp.id('class_a'), pg_temp.id('teacher_b')); -- a second teacher of the class

create function pg_temp.signed_by(which public.recitation_kind) returns uuid language sql security definer as $$
  select recorded_by from public.recitations where student_id = pg_temp.id('yusuf') and day = private.school_today() and kind = which;
$$;

select pg_temp.sign_in('teacher_a');
insert into public.recitations (student_id, day, kind, juz, quarters, result, note, recorded_by)
values (pg_temp.id('yusuf'), private.school_today(), 'dhor', 2, '{1}', 'good', 'Signed by someone else', pg_temp.id('teacher_b'));
select is(pg_temp.signed_by('dhor'), pg_temp.id('teacher_a'), 'a lesson cannot be written in the name of another teacher');
update public.recitations set recorded_by = pg_temp.id('teacher_b') where student_id = pg_temp.id('yusuf');
select is(pg_temp.signed_by('dhor'), pg_temp.id('teacher_a'), 'and not be given another name afterwards');

create function pg_temp.latest_change() returns timestamptz language sql security definer as $$
  select max(updated_at) from public.recitations where student_id = pg_temp.id('yusuf') and day = private.school_today();
$$;
update public.recitations set updated_at = '2100-01-01' where student_id = pg_temp.id('yusuf');
select is(pg_temp.latest_change(), now(), 'a time to come cannot hold back the daily record');
update public.recitations set updated_at = '2100-01-01', note = 'With a note' where student_id = pg_temp.id('yusuf') and kind = 'dhor';
select is(pg_temp.latest_change(), now(), 'and neither can it together with a change');

select pg_temp.sign_in('teacher_b');
update public.recitations set updated_at = now() where student_id = pg_temp.id('yusuf');
select is(pg_temp.signed_by('dhor'), pg_temp.id('teacher_a'), 'when only the time moves, the name stays');
update public.recitations set note = 'Another note' where student_id = pg_temp.id('yusuf') and kind = 'dhor';
select is(pg_temp.signed_by('dhor'), pg_temp.id('teacher_b'), 'whoever changes a note signs it');
select is(pg_temp.signed_by('sabaq'), pg_temp.id('teacher_a'), 'the other lessons of the day keep their name');

select public.delete_recitation(pg_temp.id('yusuf'), (select id from public.recitations where student_id = pg_temp.id('yusuf') and kind = 'dhor'));
select is(pg_temp.signed_by('sabaq'), pg_temp.id('teacher_a'), 'also when one of them is deleted');
select pg_temp.save_sabaq('yusuf', 1);
select is(pg_temp.signed_by('sabaq'), pg_temp.id('teacher_a'), 'saving the same lesson again does not change whose note it is');

select pg_temp.be_owner();
update public.recitations set recorded_by = pg_temp.id('teacher_b') where student_id = pg_temp.id('yusuf');
select is(pg_temp.signed_by('sabaq'), pg_temp.id('teacher_b'), 'the server itself may say who it was');

-- Attendance -------------------------------------------------------------------
create function pg_temp.marked() returns text language sql security definer as $$
  select status || ' ' || (marked_by = pg_temp.id('teacher_a'))::text || ' ' || (marked_at = now())::text
  from public.attendance where student_id = pg_temp.id('maryam') and day = private.school_today() - 1;
$$;
select pg_temp.sign_in('teacher_a');
insert into public.attendance (student_id, day, status, marked_by, marked_at)
values (pg_temp.id('maryam'), private.school_today() - 1, 'late', pg_temp.id('teacher_b'), '2020-01-01');
select is(pg_temp.marked(), 'late true true', 'attendance carries the name and the time of who took it');
select pg_temp.sign_in('teacher_b');
insert into public.attendance (student_id, day, status) values (pg_temp.id('maryam'), private.school_today() - 1, 'late')
on conflict (student_id, day) do update set status = excluded.status;
select is(pg_temp.marked(), 'late true true', 'the same again changes nothing');
insert into public.attendance (student_id, day, status) values (pg_temp.id('maryam'), private.school_today() - 1, 'present')
on conflict (student_id, day) do update set status = excluded.status;
select is(pg_temp.marked(), 'present false true', 'whoever corrects it signs it');
select throws_ok($$ update public.attendance set day = day - 1 $$, '22023', null, 'attendance cannot be moved to another day, which would leave the alert of the first day waiting');
select throws_ok($$ update public.attendance set student_id = pg_temp.id('yusuf') where student_id = pg_temp.id('maryam') $$, '22023', null, 'and not to another student');
select pg_temp.be_owner();
update public.attendance set day = day - 1 where student_id = pg_temp.id('maryam') and day = private.school_today() - 1;
select is((select count(*)::int from public.attendance where student_id = pg_temp.id('maryam') and day = private.school_today() - 2), 1, 'the server itself may move it');
select pg_temp.sign_in('teacher_b');
select throws_ok($$ delete from public.attendance $$, '42501', null, 'a teacher cannot take attendance away, which would leave the alert waiting');
select pg_temp.sign_in('admin');
select throws_ok($$ delete from public.attendance $$, '42501', null, 'and neither can an admin');

-- Complete ---------------------------------------------------------------------
select pg_temp.sign_in('teacher_a');
create function pg_temp.next(kind text, columns text, vals text) returns text language sql as $$
  select format('insert into public.next_portions (student_id, kind, slot, %s) values (%L, %L, %s, %s)', columns, pg_temp.id('maryam'), kind, case kind when 'dhor' then 2 else 1 end, vals);
$$;
delete from public.next_portions where student_id = pg_temp.id('maryam');
select throws_ok(pg_temp.next('sabaq', 'juz', 'null'), '23514', null, 'a next sabaq needs a first ayah');
select throws_ok(pg_temp.next('sabaq', 'start_surah, start_ayah, end_surah', '4, 1, 4'), '23514', null, 'and an end that is whole');
select throws_ok(pg_temp.next('sabaq_para', 'juz', '5'), '23514', null, 'a next para needs a first page');
select throws_ok(pg_temp.next('dhor', 'juz', '5'), '23514', null, 'a next dhor needs quarters');
select throws_ok(pg_temp.next('juz_test', 'juz, quarters', $$5, '{5}'$$), '23514', null, 'and quarters that exist');
select lives_ok(pg_temp.next('sabaq_para', 'juz, page_from', '5, 82'), 'a para up to the latest sabaq is complete');
select lives_ok(pg_temp.next('juz_test', 'juz, quarters', $$5, '{1,2,3,4}'$$), 'a test without a date is complete');

select throws_ok($$ update public.student_setup set print_name = repeat('x', 101) $$, '23514', null, 'no print with a name of more than 100 letters');

select pg_temp.sign_in('admin');
select throws_ok($$ insert into public.classes (name) values ('  ') $$, '23514', null, 'no class without a name');
select throws_ok(format('update public.staff set display_name = %L where profile_id = %L', '', pg_temp.id('teacher_a')), '23514', null, 'no teacher without a name');
select throws_ok($$ update public.school_settings set school_name = repeat('x', 101) $$, '23514', null, 'no school with a very long name');
select throws_ok($$ update public.school_settings set school_days = '{8}' $$, '23514', null, 'no school days that do not exist');

select pg_temp.be_owner();
select is_empty($$
  select p.oid::regprocedure::text from pg_proc p
  where p.proname in ('sign_lesson', 'sign_attendance') and has_function_privilege('authenticated', p.oid, 'execute')
$$, 'the rules cannot be called by themselves');

select * from finish();
rollback;
