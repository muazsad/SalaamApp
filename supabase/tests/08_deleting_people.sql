-- Section 10: "Deleting a teacher's or parent's login keeps the students' records."
begin;
\ir helpers.psql
select plan(18);

select pg_temp.sign_in('teacher_a');
insert into public.attendance (student_id, day, status)
values (pg_temp.id('maryam'), private.school_today() - 1, 'late');
select pg_temp.sign_in('mother');
select public.register_push_token('test-phone');
select pg_temp.be_owner();
insert into public.messages (profile_id, student_id, day, kind, title, body)
values (pg_temp.id('mother'), pg_temp.id('yusuf'), private.school_today(), 'daily_record', 'Test', 'Test');

-- A teacher leaves. teacher_a taught class A, and is Dawud's parent.
select lives_ok($$ delete from auth.users where id = pg_temp.id('teacher_a') $$, 'a teacher''s login can be deleted');
select is((select count(*) from public.profiles where id = pg_temp.id('teacher_a')), 0::bigint,
  'the teacher''s name and email are gone');
select is((select count(*) from public.staff where profile_id = pg_temp.id('teacher_a')), 0::bigint,
  'the teacher is no longer staff');
select is((select count(*) from public.class_teachers where class_id = pg_temp.id('class_a')), 0::bigint,
  'the teacher no longer teaches the class');
select results_eq($$
  select student_id, result::text, recorded_by from public.recitations
  where student_id in (pg_temp.id('yusuf'), pg_temp.id('maryam')) order by student_id
$$, $$
  select s.id, 'good', null::uuid from public.students s
  where s.id in (pg_temp.id('yusuf'), pg_temp.id('maryam')) order by s.id
$$, 'the recitations that the teacher saved are still there, without the teacher');
select is((select count(*) from public.recitation_mistakes m join public.recitations r on r.id = m.recitation_id
  where r.student_id in (pg_temp.id('yusuf'), pg_temp.id('maryam'))), 2::bigint, 'and so are their mistake counts');
select is((select count(*) from public.attendance
  where student_id in (pg_temp.id('yusuf'), pg_temp.id('maryam')) and marked_by is null), 3::bigint,
  'the attendance that the teacher took is still there, without the teacher');
select is((select count(*) from public.next_portions
  where student_id in (pg_temp.id('yusuf'), pg_temp.id('maryam'))), 2::bigint, 'what is next is still there');
select is((select count(*) from public.students where id = pg_temp.id('dawud')), 1::bigint,
  'the teacher''s own child is still a student');
select is((select count(*) from public.recitations where student_id = pg_temp.id('dawud')), 1::bigint,
  'the teacher''s own child''s recitations are still there');

-- A parent leaves.
select lives_ok($$ delete from auth.users where id = pg_temp.id('mother') $$, 'a parent''s login can be deleted');
select is((select count(*) from public.profiles where id = pg_temp.id('mother')), 0::bigint,
  'the parent''s name and email are gone');
select is((select count(*) from public.push_tokens where token = 'test-phone'), 0::bigint,
  'the parent''s phone is gone');
select is((select count(*) from public.messages where profile_id = pg_temp.id('mother')), 0::bigint,
  'messages to the parent are gone');
select is((select array_agg(profile_id) from public.guardians where student_id = pg_temp.id('yusuf')),
  array[pg_temp.id('father')], 'the other parent is still linked to the child');
select is((select count(*) from public.students where id = pg_temp.id('yusuf')), 1::bigint,
  'the child is still a student');
select is((select count(*) from public.recitations where student_id = pg_temp.id('yusuf')), 1::bigint,
  'the child''s recitations are still there');
select is((select count(*) from public.attendance where student_id = pg_temp.id('yusuf')), 1::bigint,
  'the child''s attendance is still there');

select * from finish();
rollback;
