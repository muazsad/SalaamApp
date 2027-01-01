-- Migration 0019 made the access rules quicker, and nobody may gain or lose anything by it. So everyone in helpers.psql
-- reads every table and tries every way to write, and what they get is compared with what the old rules said: the
-- functions can_view_student, can_manage_student and can_manage_recitation, asked about every row.
begin;
\ir helpers.psql
select plan(23);

-- Yusuf and Maryam (class A) and Dawud (class B) have a row in every table. Two new students, one in each class, have
-- next to nothing, so that there is something to add. Teacher B is a parent of the one in class A.
select pg_temp.add_person(name) from unnest(array['inactive_teacher', 'nobody']) as name;
insert into public.staff (profile_id, display_name, is_active) values (pg_temp.id('inactive_teacher'), 'Test Inactive', false);
insert into public.class_teachers (class_id, teacher_id) values (pg_temp.id('class_a'), pg_temp.id('inactive_teacher'));
insert into public.students (id, full_name, class_id) values
  (pg_temp.id('new_a'), 'New in A', pg_temp.id('class_a')), (pg_temp.id('new_b'), 'New in B', pg_temp.id('class_b'));
insert into public.guardians (profile_id, student_id) values (pg_temp.id('teacher_b'), pg_temp.id('new_a'));

create temporary table old_ones as select pg_temp.id(name) as id, name from unnest(array['yusuf', 'maryam', 'dawud']) as name;
create temporary table new_ones as select pg_temp.id(name) as id, name from unnest(array['new_a', 'new_b']) as name;
insert into public.courses (id, name) values (pg_temp.id('course'), 'Test course');
insert into public.course_students (student_id, course_id) select id, pg_temp.id('course') from old_ones;
insert into public.grades (student_id, course_id, grade) select id, pg_temp.id('course'), 80 from old_ones;
insert into public.absence_reports (id, student_id, first_day, last_day, reason) select gen_random_uuid(), id, private.school_today(), private.school_today(), 'Made up' from old_ones;
update public.attendance set status = 'absent' where student_id in (select id from old_ones);  -- queues the alerts
-- A lesson of yesterday for everyone, without a count, so that there is something to count.
create temporary table lessons as select gen_random_uuid() as recitation_id, id as student_id, name from (table old_ones union all table new_ones) as everyone;
insert into public.recitations (id, student_id, day, kind, juz, page_from, page_to, result)
select recitation_id, student_id, private.school_today() - 1, 'sabaq_para', 5, 82, 84, 'good' from lessons;

-- Reading -----------------------------------------------------------------------------------

/** Every row that the person who asks can read, and the student it is about. */
create function pg_temp.readable() returns table (what text, student_id uuid, key text) language sql as $$
  select 'students', id, '' from public.students
  union all select 'student_setup', student_id, '' from public.student_setup
  union all select 'finished_juz', student_id, juz::text from public.finished_juz
  union all select 'attendance', student_id, day::text from public.attendance
  union all select 'recitations', student_id, id::text from public.recitations
  union all select 'next_portions', student_id, kind::text || slot from public.next_portions
  union all select 'course_students', student_id, course_id::text from public.course_students
  union all select 'grades', student_id, id::text from public.grades
  union all select 'absence_reports', student_id, id::text from public.absence_reports
  union all select 'messages', student_id, id::text from public.messages
  union all select 'recitation_mistakes', null, recitation_id::text from public.recitation_mistakes;
$$;
create temporary table every_row as select * from pg_temp.readable();

/** What the old rules let the person who asks read. */
create function pg_temp.formerly_readable() returns table (what text, student_id uuid, key text) language sql as $$
  select * from every_row
  where case what
    when 'recitation_mistakes' then private.can_manage_recitation(key::uuid)
    when 'messages' then student_id is not null and private.can_manage_student(student_id)  -- as in 0018
    else private.can_view_student(student_id)
  end;
$$;

-- Writing -----------------------------------------------------------------------------------

/** Whether a command changes any row, as the person who asks. It is always undone. */
create function pg_temp.works(command text) returns boolean language plpgsql as $$
declare
  n integer;
begin
  execute command;
  get diagnostics n = row_count;
  raise exception using errcode = 'ZZ001', message = (n > 0)::text;
exception
  when sqlstate 'ZZ001' then return sqlerrm::boolean;
  when insufficient_privilege then return false;
end $$;

/** Every way to write about a student. To move a row takes the right to both, so it is named after both. */
create temporary table attempts as
select 'change ' || what || ' of ' || name as attempt, id, id as other, format('update public.%I set student_id = student_id where student_id = %L', what, id) as command
from old_ones cross join unnest(array['student_setup', 'finished_juz', 'attendance', 'recitations', 'next_portions']) as what
union all
select 'delete ' || what || ' of ' || name, id, id, format('delete from public.%I where student_id = %L', what, id)
from old_ones cross join unnest(array['student_setup', 'finished_juz', 'recitations', 'next_portions']) as what
union all
select 'add ' || what || ' to ' || name, id, id, format('insert into public.%I (student_id, %s) values (%L, %s)', what, columns, id, given)
from new_ones cross join (values
  ('student_setup', 'lines_per_page, current_juz', '15, 1'),
  ('finished_juz', 'juz, finished_on', '3, private.school_today()'),
  ('attendance', 'day, status', 'private.school_today(), ''present'''),
  ('recitations', 'day, kind, juz, page_from, page_to, result', 'private.school_today(), ''sabaq_para'', 5, 82, 84, ''good'''),
  ('next_portions', 'kind, juz, page_from', '''sabaq_para'', 5, 82')
) as rows (what, columns, given)
union all
select 'move finished_juz from ' || a.name || ' to ' || b.name, a.id, b.id, format('update public.finished_juz set student_id = %L where student_id = %L', b.id, a.id)
from old_ones a cross join new_ones b
union all
select 'count ' || name, student_id, student_id, format('insert into public.recitation_mistakes values (%L, 3)', recitation_id) from lessons
union all
select 'change the count of ' || o.name, o.id, o.id, format('update public.recitation_mistakes set mistakes = 9 where recitation_id in (select id from public.recitations where student_id = %L)', o.id) from old_ones o
union all
select 'delete the count of ' || o.name, o.id, o.id, format('delete from public.recitation_mistakes where recitation_id in (select id from public.recitations where student_id = %L)', o.id) from old_ones o;

grant select on every_row, attempts to authenticated;

-- Everyone, one after the other ------------------------------------------------------------------

create function pg_temp.reads_as_before(name text) returns text language sql as $$
  select pg_temp.sign_in(name);
  select is_empty($q$
    (select 'more', * from pg_temp.readable() except all select 'more', * from pg_temp.formerly_readable())
    union all
    (select 'less', * from pg_temp.formerly_readable() except all select 'less', * from pg_temp.readable())
  $q$, name || ' reads the same rows as before');
$$;
create function pg_temp.writes_as_before(name text) returns text language sql as $$
  select pg_temp.sign_in(name);
  select is_empty($q$
    select attempt from attempts where pg_temp.works(command) <> (private.can_manage_student(id) and private.can_manage_student(other))
  $q$, name || ' writes the same rows as before');
$$;
select pg_temp.reads_as_before(name) from unnest(array[
  'admin', 'former_admin', 'teacher_a', 'teacher_b', 'inactive_teacher', 'mother', 'father', 'other_parent', 'nobody'
]) with ordinality as everyone (name, n) order by n;
select pg_temp.writes_as_before(name) from unnest(array[
  'admin', 'former_admin', 'teacher_a', 'teacher_b', 'inactive_teacher', 'mother', 'father', 'other_parent', 'nobody'
]) with ordinality as everyone (name, n) order by n;

-- The comparison means something only when there is something to read and to write.
select pg_temp.sign_in('teacher_a');
select results_eq($$ select what, count(distinct student_id)::integer from pg_temp.readable() where student_id is not null group by 1 order by 1 $$, $$ values
  ('absence_reports', 3), ('attendance', 3), ('course_students', 3), ('finished_juz', 3), ('grades', 3), ('messages', 2),
  ('next_portions', 3), ('recitations', 4), ('student_setup', 3), ('students', 4)
$$, 'teacher_a reads class A, and their own child but for the alerts');
select is((select count(*)::integer from attempts where pg_temp.works(command)), 32, 'and writes for class A only');
select pg_temp.sign_in('admin');
select is((select count(*)::integer from attempts where not pg_temp.works(command)), 0, 'an admin can do every one of them');

-- An admin sees a student whom no list holds yet, which the app needs to hear that someone was added.
select lives_ok($$
  insert into public.students (id, full_name, class_id) values (pg_temp.id('later'), 'Later', pg_temp.id('class_a')) returning id
$$, 'an admin reads back a student who was just added');

select pg_temp.be_owner();
select is_empty($$
  select tablename, policyname from pg_policies
  where schemaname = 'public' and (qual ~ '(?<!SELECT )private\.can_(view|manage)_' or with_check ~ '(?<!SELECT )private\.can_(view|manage)_')
    and policyname <> 'staff and parents read'
$$, 'no access rule calls a function for each row, but for the few school classes');

select * from finish();
rollback;
