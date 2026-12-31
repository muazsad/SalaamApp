-- Section 10: what teachers and admins can and cannot do.
begin;
\ir helpers.psql
select plan(48);

insert into public.messages (profile_id, student_id, day, kind, title, body) values
  (pg_temp.id('mother'),    pg_temp.id('yusuf'), private.school_today(), 'daily_record', 'Test', 'Test'),
  (pg_temp.id('teacher_a'), pg_temp.id('dawud'), private.school_today(), 'daily_record', 'Test', 'Test');

-- "A teacher sees and records only their own class."
select pg_temp.sign_in('teacher_b');
select is((select array_agg(id) from public.students), array[pg_temp.id('dawud')],
  'a teacher sees only the students in their own class');
select is((select array_agg(distinct student_id) from public.recitations), array[pg_temp.id('dawud')],
  'a teacher sees only their own class''s recitations');
select is((select array_agg(mistakes) from public.recitation_mistakes), array[5::smallint],
  'a teacher sees mistake counts for their own class only');
select is((select array_agg(distinct student_id) from public.attendance), array[pg_temp.id('dawud')],
  'a teacher sees only their own class''s attendance');
select is((select array_agg(distinct student_id) from public.next_portions), array[pg_temp.id('dawud')],
  'a teacher sees what is next for their own class only');
select is((select array_agg(distinct student_id) from public.student_setup), array[pg_temp.id('dawud')],
  'a teacher sees only their own class''s set-up');
select is((select array_agg(distinct student_id) from public.finished_juz), array[pg_temp.id('dawud')],
  'a teacher sees only their own class''s finished juz');
select is((select array_agg(distinct student_id) from public.messages), array[pg_temp.id('dawud')],
  'a teacher can check messages about their own class only');
select is((select array_agg(email) from public.profiles), array['teacher_b@test.example'],
  'a teacher sees no email but their own');
select lives_ok($$ select pg_temp.save_sabaq('dawud', 1) $$,
  'a teacher can save a recitation for their own class');
select throws_ok($$ select pg_temp.save_sabaq('yusuf', 1) $$, '42501', null,
  'a teacher cannot save a recitation for another class');
select is(pg_temp.rows_changed($$ delete from public.recitations where student_id = pg_temp.id('yusuf') $$), 0,
  'a teacher cannot delete another class''s recitation');
select throws_ok($$ update public.recitations set student_id = pg_temp.id('yusuf') $$, '42501', null,
  'a teacher cannot move a recitation to a student in another class');
select throws_ok($$
  insert into public.attendance (student_id, day, status)
  values (pg_temp.id('yusuf'), private.school_today() - 1, 'absent')
$$, '42501', null, 'a teacher cannot take attendance for another class');
select is(pg_temp.rows_changed($$
  update public.attendance set status = 'late' where student_id = pg_temp.id('dawud')
$$), 1, 'a teacher can correct attendance for their own class');
select is(pg_temp.rows_changed($$
  update public.student_setup set current_juz = 6
$$), 1, 'a teacher can change the set-up for their own class, and only there');
select lives_ok($$
  insert into public.finished_juz values (pg_temp.id('dawud'), 5, private.school_today())
$$, 'a teacher can mark a juz as finished for their own class');
select throws_ok($$
  insert into public.finished_juz values (pg_temp.id('yusuf'), 5, private.school_today())
$$, '42501', null, 'a teacher cannot mark a juz as finished for another class');

-- "They cannot move students or make themselves admin."
select is(pg_temp.rows_changed($$ update public.students set class_id = pg_temp.id('class_a') $$), 0,
  'a teacher cannot move a student to another class');
select throws_ok($$
  insert into public.students (full_name, class_id) values ('New', pg_temp.id('class_b'))
$$, '42501', null, 'a teacher cannot add a student');
select is(pg_temp.rows_changed($$ delete from public.students $$), 0, 'a teacher cannot delete a student');
select is(pg_temp.rows_changed($$ update public.staff set is_admin = true $$), 0,
  'a teacher cannot make themselves admin');
select throws_ok($$
  insert into public.class_teachers (class_id, teacher_id)
  values (pg_temp.id('class_a'), pg_temp.id('teacher_b'))
$$, '42501', null, 'a teacher cannot give themselves another class');
select throws_ok($$
  insert into public.guardians (profile_id, student_id) values (pg_temp.id('teacher_b'), pg_temp.id('yusuf'))
$$, '42501', null, 'a teacher cannot link themselves to a child');
select is(pg_temp.rows_changed($$ update public.school_settings set absence_alert_minutes = 2 $$), 0,
  'a teacher cannot change school settings');
select throws_ok($$ select public.claim_due_messages() $$, '42501', null,
  'a teacher cannot take messages from the queue');

-- "A teacher who is also a parent cannot see mistakes or change records for their own child in
-- another class."
select pg_temp.sign_in('teacher_a');
select set_eq($$ select id from public.students $$,
  $$ values (pg_temp.id('yusuf')), (pg_temp.id('maryam')), (pg_temp.id('dawud')) $$,
  'a teacher who is also a parent sees their class and their own child');
select is((select count(*) from public.recitations where student_id = pg_temp.id('dawud')), 1::bigint,
  'a teacher who is also a parent sees their own child''s recitations');
select is((
  select count(*) from public.recitations r join public.recitation_mistakes m on m.recitation_id = r.id
  where r.student_id = pg_temp.id('dawud')
), 0::bigint, 'a teacher who is also a parent cannot see their own child''s mistakes');
select set_eq($$ select mistakes::integer from public.recitation_mistakes $$, array[3, 4],
  'a teacher who is also a parent still sees mistakes for the class they teach');
select throws_ok($$ select pg_temp.save_sabaq('dawud', 0) $$, '42501', null,
  'a teacher who is also a parent cannot save a recitation for their own child');
select is(pg_temp.rows_changed($$
  update public.recitations set result = 'good' where student_id = pg_temp.id('dawud')
$$), 0, 'a teacher who is also a parent cannot change their own child''s result');
select is(pg_temp.rows_changed($$
  delete from public.recitations where student_id = pg_temp.id('dawud')
$$), 0, 'a teacher who is also a parent cannot delete their own child''s recitation');
select is(pg_temp.rows_changed($$
  update public.attendance set status = 'present' where student_id = pg_temp.id('dawud')
$$), 0, 'a teacher who is also a parent cannot change their own child''s attendance');
select is((select count(*) from public.messages where student_id = pg_temp.id('dawud')), 0::bigint,
  'a teacher who is also a parent cannot see the message queue for their own child');

-- "A teacher made inactive loses access at once." The login is still signed in.
select pg_temp.be_owner();
update public.staff set is_active = false where profile_id = pg_temp.id('teacher_b');
select pg_temp.sign_in('teacher_b');
select is((select count(*) from public.students), 0::bigint, 'an inactive teacher sees no students');
select is((select count(*) from public.recitations), 0::bigint, 'an inactive teacher sees no recitations');
select is((select count(*) from public.recitation_mistakes), 0::bigint, 'an inactive teacher sees no mistakes');
select is((select count(*) from public.classes), 0::bigint, 'an inactive teacher sees no classes');
select throws_ok($$ select pg_temp.save_sabaq('dawud', 1) $$, '42501', null,
  'an inactive teacher cannot save a recitation');
select pg_temp.sign_in('former_admin');
select is((select count(*) from public.students), 0::bigint, 'an inactive admin sees no students');
select is(pg_temp.rows_changed($$ update public.staff set is_active = true $$), 0,
  'an inactive admin cannot make themselves active again');

-- Section 2: an admin sees everyone, and is the only one who looks after people and settings.
select pg_temp.sign_in('admin');
select is((select count(*) from public.students
  where id in (pg_temp.id('yusuf'), pg_temp.id('maryam'), pg_temp.id('dawud'))), 3::bigint,
  'an admin sees students in every class');
select is((select mistakes from public.recitation_mistakes m join public.recitations r on r.id = m.recitation_id
  where r.student_id = pg_temp.id('yusuf')), 3::smallint, 'an admin sees mistake counts in every class');
select lives_ok($$ select pg_temp.save_sabaq('yusuf', 2) $$, 'an admin can correct a recitation in any class');
select is(pg_temp.rows_changed($$
  update public.students set class_id = pg_temp.id('class_b') where id = pg_temp.id('maryam')
$$), 1, 'an admin can move a student');
select is(pg_temp.rows_changed($$ update public.school_settings set absence_alert_minutes = 30 $$), 1,
  'an admin can change school settings');
-- The move takes effect for the teachers straight away.
select pg_temp.sign_in('teacher_a');
select is((select count(*) from public.students where id = pg_temp.id('maryam')), 0::bigint,
  'a teacher loses sight of a student who has moved to another class');

select * from finish();
rollback;
