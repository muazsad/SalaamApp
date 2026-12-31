-- Section 10: what a parent can and cannot do.
begin;
\ir helpers.psql
select plan(43);

insert into public.messages (profile_id, student_id, day, kind, title, body)
values (pg_temp.id('mother'), pg_temp.id('yusuf'), private.school_today(), 'daily_record', 'Test', 'Test');

select pg_temp.sign_in('mother');

-- "A parent sees only their own child, and that child's records and what is next."
select is((select array_agg(id) from public.students), array[pg_temp.id('yusuf')],
  'a parent sees their own child and no other');
select is((select array_agg(distinct student_id) from public.recitations), array[pg_temp.id('yusuf')],
  'a parent sees their own child''s recitations and no others');
select is((select note from public.recitations), 'A test note', 'a parent can read the teacher''s note');
select is((select array_agg(distinct student_id) from public.attendance), array[pg_temp.id('yusuf')],
  'a parent sees their own child''s attendance and no others');
select is((select array_agg(distinct student_id) from public.next_portions), array[pg_temp.id('yusuf')],
  'a parent sees what is next for their own child and no others');
select is((select start_ayah from public.next_portions), 77::smallint, 'a parent sees the next portion itself');
select is((select array_agg(distinct student_id) from public.student_setup), array[pg_temp.id('yusuf')],
  'a parent sees their own child''s set-up and no others');
select is((select array_agg(distinct student_id) from public.finished_juz), array[pg_temp.id('yusuf')],
  'a parent sees their own child''s finished juz and no others');

-- "A parent cannot read mistake counts, directly or by joining tables."
select is((select count(*) from public.recitation_mistakes), 0::bigint,
  'a parent cannot read mistake counts directly');
select is((
  select count(m.mistakes) from public.recitations r
  left join public.recitation_mistakes m on m.recitation_id = r.id
), 0::bigint, 'a parent cannot read mistake counts by joining from recitations');
select is((
  select count(*) from public.students s
  join public.recitations r on r.student_id = s.id
  where exists (select 1 from public.recitation_mistakes m where m.recitation_id = r.id)
), 0::bigint, 'a parent cannot find out that mistakes were counted');
select is_empty($$
  select table_name, column_name from information_schema.columns
  where table_schema = 'public' and column_name ilike '%mistake%'
    and table_name <> 'recitation_mistakes'
$$, 'no other table has a column for mistakes');

-- "A parent cannot change a result, delete a record, save a recitation, change attendance, link
-- themselves to another child, or make themselves staff."
select is(pg_temp.rows_changed($$ update public.recitations set result = 'good', note = 'Changed' $$), 0,
  'a parent cannot change a result');
select is(pg_temp.rows_changed($$ delete from public.recitations $$), 0,
  'a parent cannot delete a recitation');
select throws_ok($$ select pg_temp.save_sabaq('yusuf', 0) $$, '42501', null,
  'a parent cannot save a recitation for their own child');
select throws_ok($$ select pg_temp.save_sabaq('maryam', 0) $$, '42501', null,
  'a parent cannot save a recitation for another child');
select throws_ok($$
  insert into public.recitations (student_id, day, kind, juz, quarters, result)
  values (pg_temp.id('yusuf'), private.school_today(), 'dhor', 2, '{1}', 'good')
$$, '42501', null, 'a parent cannot add a recitation directly');
select throws_ok($$
  insert into public.recitation_mistakes (recitation_id, mistakes)
  select id, 0 from public.recitations
$$, '42501', null, 'a parent cannot add a mistake count');
select is(pg_temp.rows_changed($$ update public.attendance set status = 'excused' $$), 0,
  'a parent cannot change attendance');
select is(pg_temp.rows_changed($$ delete from public.attendance $$), 0,
  'a parent cannot delete attendance');
select throws_ok($$
  insert into public.attendance (student_id, day, status)
  values (pg_temp.id('yusuf'), private.school_today() - 1, 'present')
$$, '42501', null, 'a parent cannot add attendance');
select is(pg_temp.rows_changed($$ update public.next_portions set start_ayah = 1 $$), 0,
  'a parent cannot change what is next');
select is(pg_temp.rows_changed($$ update public.student_setup set current_juz = 30 $$), 0,
  'a parent cannot change the set-up');
select is(pg_temp.rows_changed($$ delete from public.finished_juz $$), 0,
  'a parent cannot change finished juz');
select throws_ok($$
  insert into public.guardians (profile_id, student_id) values (pg_temp.id('mother'), pg_temp.id('maryam'))
$$, '42501', null, 'a parent cannot link themselves to another child');
select is(pg_temp.rows_changed($$ update public.guardians set student_id = pg_temp.id('maryam') $$), 0,
  'a parent cannot move their link to another child');
select throws_ok($$
  insert into public.staff (profile_id, display_name, is_admin) values (pg_temp.id('mother'), 'Me', true)
$$, '42501', null, 'a parent cannot make themselves staff');
select throws_ok($$
  insert into public.class_teachers (class_id, teacher_id)
  values (pg_temp.id('class_a'), pg_temp.id('teacher_b'))
$$, '42501', null, 'a parent cannot choose who teaches a class');
select is(pg_temp.rows_changed($$ update public.students set full_name = 'Changed' $$), 0,
  'a parent cannot change a student');
select is(pg_temp.rows_changed($$ update public.school_settings set absence_alert_minutes = 2 $$), 0,
  'a parent cannot change school settings');

-- "A parent cannot see other people's emails, the class list, or the message queue."
select is((select array_agg(email) from public.profiles), array['mother@test.example'],
  'a parent sees no email but their own');
select is((select count(*) from public.classes), 0::bigint, 'a parent cannot see the class list');
select is((select count(*) from public.class_teachers), 0::bigint, 'a parent cannot see who teaches which class');
select is((select array_agg(profile_id) from public.guardians), array[pg_temp.id('mother')],
  'a parent cannot see who the other parents are');
select is((select count(*) from public.messages), 0::bigint,
  'a parent cannot see the message queue, not even messages to themselves');
select throws_ok($$ select public.claim_due_messages() $$, '42501', null,
  'a parent cannot take messages from the queue');
select throws_ok($$
  insert into public.messages (profile_id, student_id, day, kind, title, body)
  values (pg_temp.id('father'), pg_temp.id('yusuf'), private.school_today(), 'absence', 'Fake', 'Fake')
$$, '42501', null, 'a parent cannot write a message');

-- The other parent of the same child sees the same child.
select pg_temp.sign_in('father');
select is((select array_agg(id) from public.students), array[pg_temp.id('yusuf')],
  'the second parent of the same child sees that child');

-- After all of the above, nothing has really changed.
select pg_temp.be_owner();
select is((select result::text || ' ' || note from public.recitations where student_id = pg_temp.id('yusuf')),
  'good A test note', 'the recitation is as the teacher saved it');
select is((select mistakes from public.recitation_mistakes m join public.recitations r on r.id = m.recitation_id
  where r.student_id = pg_temp.id('yusuf')), 3::smallint, 'the mistake count is still there');
select is((select status::text from public.attendance where student_id = pg_temp.id('yusuf')), 'present',
  'the attendance is as the teacher saved it');
select is((select count(*) from public.guardians where profile_id = pg_temp.id('mother')), 1::bigint,
  'the parent is still linked to one child');
select is((select count(*) from public.staff where profile_id = pg_temp.id('mother')), 0::bigint,
  'the parent is not staff');

select * from finish();
rollback;
