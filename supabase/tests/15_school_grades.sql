-- School grades (section 14 of the spec, migration 0009): who may read and write them, how they are saved, and
-- who hears about a grade under 70.
begin;
\ir helpers.psql
select plan(116);

-- Yusuf and Maryam (class A) take math, and Yusuf takes English too. Dawud (class B) takes math and art.
select pg_temp.be_owner();
insert into public.courses (id, name) values
  (pg_temp.id('math'), 'Test math'), (pg_temp.id('english'), 'Test English'), (pg_temp.id('art'), 'Test art');
insert into public.course_students (student_id, course_id) values
  (pg_temp.id('yusuf'), pg_temp.id('math')), (pg_temp.id('yusuf'), pg_temp.id('english')),
  (pg_temp.id('maryam'), pg_temp.id('math')),
  (pg_temp.id('dawud'), pg_temp.id('math')), (pg_temp.id('dawud'), pg_temp.id('art'));
insert into public.grades (student_id, course_id, day, grade, percent_complete, missing_work) values
  (pg_temp.id('yusuf'),  pg_temp.id('math'), private.school_today() - 7, 81, 20, 2),
  (pg_temp.id('maryam'), pg_temp.id('math'), private.school_today() - 7, 91, 30, 0),
  (pg_temp.id('dawud'),  pg_temp.id('math'), private.school_today() - 7, 71, 40, 1),
  (pg_temp.id('dawud'),  pg_temp.id('art'),  private.school_today() - 7, 95, 50, 0);

-- Says how it went: "fine", or the code of the error.
create function pg_temp.try(command text) returns text language plpgsql as $$
begin
  execute command;
  return 'fine';
exception when others then
  return sqlstate;
end $$;
create function pg_temp.try_as(name text, command text) returns text language plpgsql as $$
begin
  perform pg_temp.sign_in(name);
  return pg_temp.try(command);
end $$;

-- What is there, whoever asks: "81.0 20 2". A number that was not entered is a dash.
create function pg_temp.kept(student text, course text, on_day date default private.school_today()) returns text
language sql security definer as $$
  select coalesce((select concat_ws(' ', coalesce(grade::text, '-'), coalesce(percent_complete::text, '-'), coalesce(missing_work::text, '-'))
    from public.grades where student_id = pg_temp.id(student) and course_id = pg_temp.id(course) and day = on_day), 'nothing');
$$;
create function pg_temp.grade_id(student text, course text, on_day date default private.school_today()) returns uuid language sql security definer as $$
  select id from public.grades where student_id = pg_temp.id(student) and course_id = pg_temp.id(course) and day = on_day;
$$;
-- Saves, as whoever is signed in, and says how it went. Only the numbers that are named are sent.
create function pg_temp.change(press text, student text, course text, changes jsonb) returns text language sql as $$
  select pg_temp.try(format('select public.save_grade(%L, %L, %L, %L)', pg_temp.id(student), pg_temp.id(course), changes, pg_temp.id(press)));
$$;
create function pg_temp.save(press text, student text, course text, grade numeric) returns text language sql as $$
  select pg_temp.change(press, student, course, jsonb_build_object('grade', grade));
$$;
create function pg_temp.remove(student text, grade uuid) returns text language sql as $$
  select pg_temp.try(format('select public.delete_grade(%L, %L)', pg_temp.id(student), grade));
$$;
create function pg_temp.reads() returns text language sql as $$
  select (select count(*) from public.grades) || ' grades, ' || (select count(*) from public.course_students) || ' links: '
    || coalesce((select string_agg(name, ', ' order by name) from public.courses where name like 'Test %'), 'no classes');
$$;
-- Only what this file made, so that the made-up school in the local database does not count.
create function pg_temp.low() returns text language sql as $$
  select coalesce(string_agg(s.full_name || ' ' || l.course || ' ' || l.grade, ', ' order by l.place), 'nobody')
  from public.low_grades() with ordinality as l (student_id, course_id, course, grade, day, place) join public.students s on s.id = l.student_id where l.course like 'Test %';
$$;

-- Reading ------------------------------------------------------------------------
select pg_temp.sign_in('mother');
select is(pg_temp.reads(), '1 grades, 2 links: Test English, Test math', 'a parent reads the grades and the school classes of their own child, and no others');
select is((select array_agg(distinct student_id) from public.grades), array[pg_temp.id('yusuf')], 'so nothing of another child');
select is((select count(*) from public.grades g join public.courses c on c.id = g.course_id where c.name = 'Test art'), 0::bigint, 'also not by joining tables');
select pg_temp.sign_in('other_parent');
select is(pg_temp.reads(), '1 grades, 1 links: Test math', 'another parent reads theirs');
select pg_temp.sign_in('teacher_a');
select is((select array_agg(distinct student_id order by student_id) from public.grades),
  (select array_agg(pg_temp.id(name) order by pg_temp.id(name)) from unnest(array['yusuf', 'maryam', 'dawud']) as name),
  'a teacher reads their own class, and their own child in another class as a parent does');
select pg_temp.sign_in('teacher_b');
select is(pg_temp.reads(), '2 grades, 2 links: Test art, Test English, Test math', 'a teacher of another class reads that class only');
select pg_temp.sign_in('former_admin');
select is(pg_temp.reads(), '0 grades, 0 links: no classes', 'someone who no longer works at the school reads nothing');
select pg_temp.be_owner();
select pg_temp.add_person('stranger');
select pg_temp.sign_in('stranger');
select is(pg_temp.reads(), '0 grades, 0 links: no classes', 'and neither does a login with no role');
select pg_temp.sign_out();
select is(pg_temp.try('select * from public.low_grades()'), '42501', 'signed out: nobody asks who is under 70');
select is(pg_temp.save('out', 'yusuf', 'math', 50), '42501', 'signed out: nobody saves');
select is(pg_temp.remove('yusuf', pg_temp.id('a grade')), '42501', 'signed out: nobody deletes');

-- Nobody writes to the table itself, not even an admin ------------------------------
select pg_temp.be_owner();
select is(pg_temp.try_as(name, command), '42501', name || ' cannot ' || left(command, 6) || ' a grade without the app''s functions')
from unnest(array['mother', 'teacher_a', 'admin']) as name cross join unnest(array[
  format('insert into public.grades (student_id, course_id, day, grade) values (%L, %L, %L, 100)', pg_temp.id('yusuf'), pg_temp.id('english'), private.school_today() - 30),
  'update public.grades set grade = 100',
  'delete from public.grades'
]) as command;

-- Who may save ---------------------------------------------------------------------
select pg_temp.sign_in('mother');
select is(pg_temp.save('m1', 'yusuf', 'math', 100), '42501', 'a parent cannot enter a grade for their own child');
select is(pg_temp.save('m2', 'maryam', 'math', 1), '42501', 'nor for another');
select pg_temp.sign_in('teacher_a');
select is(pg_temp.save('a1', 'dawud', 'math', 100), '42501', 'a teacher cannot enter one for their own child in another class');
select pg_temp.sign_in('teacher_b');
select is(pg_temp.save('b1', 'yusuf', 'math', 1), '42501', 'nor for a student of another class');
select pg_temp.sign_in('former_admin');
select is(pg_temp.save('f1', 'yusuf', 'math', 1), '42501', 'nor can someone who no longer works at the school');
select is(pg_temp.kept('yusuf', 'math') || ', ' || pg_temp.kept('maryam', 'math') || ', ' || pg_temp.kept('dawud', 'math'),
  'nothing, nothing, nothing', 'and nothing was saved');

-- Saving ---------------------------------------------------------------------------
select pg_temp.sign_in('teacher_a');
select is(pg_temp.save('first', 'yusuf', 'math', 84.5), 'fine', 'a teacher enters a grade');
select is(pg_temp.kept('yusuf', 'math'), '84.5 - -', 'it is for today, and what was not entered stays empty');
select is(pg_temp.kept('yusuf', 'math', private.school_today() - 7), '81.0 20 2', 'the grade of last week stays as it was');
select is((select recorded_by from public.grades where id = pg_temp.grade_id('yusuf', 'math')), pg_temp.id('teacher_a'), 'it carries the name of who entered it');
select is(pg_temp.save('second', 'yusuf', 'math', 85), 'fine', 'saving again on the same day corrects it');
select is(pg_temp.kept('yusuf', 'math'), '85.0 - -', 'instead of adding another');
select is((select count(*) from public.grades where student_id = pg_temp.id('yusuf') and course_id = pg_temp.id('math')), 2::bigint, 'so there is one for each day');
select is(pg_temp.change('third', 'yusuf', 'math', '{"percent_complete": 24, "missing_work": 0}'), 'fine', 'the other numbers can follow later');
select is(pg_temp.kept('yusuf', 'math'), '85.0 24 0', 'and a number that was not touched stays as it was. Zero missing work is a number');
select is(pg_temp.change('mistake', 'yusuf', 'math', '{"missing_work": 12}'), 'fine', 'a number in the wrong box');
select is(pg_temp.change('emptied', 'yusuf', 'math', '{"missing_work": null}'), 'fine', 'can be taken out again');
select is(pg_temp.kept('yusuf', 'math'), '85.0 24 -', 'and only that one goes');
select is(pg_temp.change('e1', 'yusuf', 'math', '{"grade": null, "percent_complete": null}'), '23514', 'refused: emptying the last numbers, because that is what deleting is for');
select is(pg_temp.change('e2', 'yusuf', 'math', '{"grade": null, "missing_work": 3}'), 'fine', 'one can be emptied and another filled at once');
select is(pg_temp.kept('yusuf', 'math'), '- 24 3', 'as long as one is left');
select is(pg_temp.change('e3', 'yusuf', 'math', '{"grade": 85, "missing_work": 0}'), 'fine', 'and back');
select pg_temp.be_owner();
update public.grades set updated_at = now() - interval '1 hour' where id = pg_temp.grade_id('yusuf', 'math');
select pg_temp.sign_in('admin');
select is(pg_temp.save('admin', 'yusuf', 'math', 86), 'fine', 'an admin enters one for anybody');
select is((select recorded_by from public.grades where id = pg_temp.grade_id('yusuf', 'math')), pg_temp.id('admin'), 'whoever corrects it signs it');
select is((select updated_at from public.grades where id = pg_temp.grade_id('yusuf', 'math')), now(), 'and the time moves');
select pg_temp.sign_in('teacher_a');

-- What cannot be right
select is(pg_temp.save('w1', 'maryam', 'math', 100.1), '23514', 'refused: more than 100');
select is(pg_temp.save('w2', 'maryam', 'math', -1), '23514', 'refused: less than 0');
select is(pg_temp.change('w3', 'maryam', 'math', '{"grade": "NaN"}'), '23514', 'refused: something that is no number');
select is(pg_temp.change('w4', 'maryam', 'math', '{"percent_complete": 101}'), '23514', 'refused: more than all of it complete');
select is(pg_temp.change('w5', 'maryam', 'math', '{"missing_work": -1}'), '23514', 'refused: less than no missing work');
select is(pg_temp.change('w6', 'maryam', 'math', '{"grade": null}'), '23514', 'refused: a grade without a number');
select is(pg_temp.change('w10', 'maryam', 'math', '{}'), '22023', 'refused: nothing at all');
select is(pg_temp.change('w12', 'yusuf', 'math', null), '22023', 'refused: no changes at all, where there is a grade already');
select is(pg_temp.change('w13', 'yusuf', 'math', 'null'), '22023', 'refused: the word null');
select is(pg_temp.change('w14', 'yusuf', 'math', '["grade"]'), '22023', 'refused: a list');
select is((select recorded_by from public.grades where id = pg_temp.grade_id('yusuf', 'math')), pg_temp.id('admin'), 'so the grade keeps the name it had');
select is(pg_temp.change('w11', 'maryam', 'math', '{"grade": 80, "day": "2020-01-01"}'), '22023', 'refused: a day of one''s own');
select is(pg_temp.try(format('select public.save_grade(%L, %L, %L, null)', pg_temp.id('maryam'), pg_temp.id('math'), '{"grade": 80}')), '23502', 'refused: a save without a number of its own');
select is(pg_temp.save('w7', 'maryam', 'english', 80), 'CP002', 'refused: a school class that the student does not take');
select is(pg_temp.save('w8', 'maryam', 'no such class', 80), 'CP002', 'refused: one that does not exist');
select is(pg_temp.save('w9', 'nobody', 'math', 80), '42501', 'refused: a student who does not exist');
select is(pg_temp.kept('maryam', 'math'), 'nothing', 'and nothing was saved');
select is(pg_temp.save('w1', 'maryam', 'math', 99.96), 'fine', 'a save that was refused can be sent again with the same number');
select is(pg_temp.kept('maryam', 'math'), '100.0 - -', 'a grade has one decimal');

-- Sent twice, because the answer to the first one got lost ------------------------------
select is(pg_temp.save('lost', 'yusuf', 'english', 70), 'fine', 'a save');
select is(pg_temp.save('lost', 'yusuf', 'english', 70), 'fine', 'that is sent again');
select is(pg_temp.kept('yusuf', 'english'), '70.0 - -', 'counts once');
select pg_temp.sign_in('admin');
select is(pg_temp.save('meanwhile', 'yusuf', 'english', 75), 'fine', 'someone else corrects it');
select pg_temp.sign_in('teacher_a');
select is(pg_temp.save('lost', 'yusuf', 'english', 70), 'fine', 'the same save arrives once more');
select is(pg_temp.kept('yusuf', 'english'), '75.0 - -', 'and does not undo the correction');
select is(pg_temp.remove('yusuf', pg_temp.grade_id('yusuf', 'english')), 'fine', 'after it was deleted');
select is(pg_temp.save('lost', 'yusuf', 'english', 70), 'fine', 'it arrives again');
select is(pg_temp.kept('yusuf', 'english'), 'nothing', 'and does not bring the grade back');

-- Two people at once. Both loaded the class before either of them saved --------------------
create temporary table remembered (id uuid);
grant all on remembered to authenticated;
select is(pg_temp.save('one', 'yusuf', 'english', 80), 'fine', 'one person enters a grade');
insert into remembered values (pg_temp.grade_id('yusuf', 'english'));
select pg_temp.sign_in('admin');
select is(pg_temp.change('other', 'yusuf', 'english', '{"percent_complete": 40}'), 'fine', 'the other only what is complete');
select is(pg_temp.kept('yusuf', 'english'), '80.0 40 -', 'which does not take the grade away');
select is(pg_temp.save('last', 'yusuf', 'english', 60), 'fine', 'another grade');
select is(pg_temp.kept('yusuf', 'english'), '60.0 40 -', 'replaces the first: the last save wins');
select is(pg_temp.save('one', 'yusuf', 'english', 80), 'fine', 'the first save arrives again');
select is(pg_temp.kept('yusuf', 'english'), '60.0 40 -', 'and does not undo the newer one');
select is(pg_temp.grade_id('yusuf', 'english'), (select id from remembered), 'the grade keeps its id through all of it');

-- Deleting ---------------------------------------------------------------------------
select pg_temp.sign_in('mother');
select is(pg_temp.remove('yusuf', pg_temp.grade_id('yusuf', 'english')), '42501', 'a parent cannot delete a grade');
select pg_temp.sign_in('teacher_b');
select is(pg_temp.remove('yusuf', pg_temp.grade_id('yusuf', 'english')), '42501', 'nor can a teacher of another class');
select is(pg_temp.remove('dawud', pg_temp.grade_id('yusuf', 'english')), 'fine', 'with the name of a student of their own');
select is(pg_temp.kept('yusuf', 'english'), '60.0 40 -', 'it finds nothing');
select pg_temp.sign_in('teacher_a');
select is(pg_temp.remove('yusuf', pg_temp.grade_id('yusuf', 'math', private.school_today() - 7)), '22023', 'one of an earlier day stays');
select pg_temp.sign_in('admin');
select is(pg_temp.remove('yusuf', pg_temp.grade_id('yusuf', 'math', private.school_today() - 7)), '22023', 'also for an admin');
select pg_temp.sign_in('teacher_a');
select is(pg_temp.remove('yusuf', pg_temp.grade_id('yusuf', 'english')), 'fine', 'a teacher deletes today''s');
select is(pg_temp.remove('yusuf', (select id from remembered)), 'fine', 'a second time does nothing');
select is(pg_temp.kept('yusuf', 'english') || ', ' || pg_temp.kept('yusuf', 'math'), 'nothing, 86.0 24 0', 'and the other class stays');

-- School classes ---------------------------------------------------------------------
select pg_temp.sign_in('teacher_a');
select is(pg_temp.try($$ insert into public.courses (name) values ('Chess') $$), '42501', 'a teacher cannot add a school class');
select is(pg_temp.rows_changed($$ update public.courses set name = 'Chess' $$), 0, 'or rename one');
select is(pg_temp.try(format('insert into public.course_students values (%L, %L)', pg_temp.id('maryam'), pg_temp.id('art'))), '42501', 'or choose who takes it');
select is(pg_temp.rows_changed('delete from public.course_students'), 0, 'or take anyone out');
select pg_temp.sign_in('mother');
select is(pg_temp.try(format('insert into public.course_students values (%L, %L)', pg_temp.id('yusuf'), pg_temp.id('art'))), '42501', 'and neither can a parent');
select is(pg_temp.rows_changed('delete from public.course_students'), 0, 'also not for their own child');
select pg_temp.sign_in('admin');
select is(pg_temp.try($$ insert into public.courses (name) values ('Test math') $$), '23505', 'two school classes cannot have the same name');
select is(pg_temp.try($$ insert into public.courses (name) values ('TEST Math') $$), '23505', 'also not in other capitals');
select is(pg_temp.try($$ insert into public.courses (name) values ('  Test math ') $$), '23505', 'or with spaces around it');
select is(pg_temp.try(format('update public.courses set name = %L where id = %L', 'test ENGLISH', pg_temp.id('math'))), '23505', 'or by renaming one');
select is(pg_temp.try(format('update public.courses set name = %L where id = %L', 'TEST Art', pg_temp.id('art'))), 'fine', 'but one can change its own capitals');
select is(pg_temp.try($$ insert into public.courses (name) values (' ') $$), '23514', 'or none');
select is(pg_temp.try(format('delete from public.courses where id = %L', pg_temp.id('art'))), '42501', 'a school class is never deleted');
select is(pg_temp.rows_changed(format('update public.courses set name = %L where id = %L', 'Test maths', pg_temp.id('math'))), 1, 'an admin renames one');
select is(pg_temp.rows_changed(format('delete from public.course_students where student_id = %L and course_id = %L', pg_temp.id('yusuf'), pg_temp.id('math'))), 1, 'and takes a student out');
select is(pg_temp.kept('yusuf', 'math'), '86.0 24 0', 'who keeps the grades');
select is(pg_temp.save('gone', 'yusuf', 'math', 90), 'CP002', 'but gets no new ones');
select pg_temp.sign_in('mother');
select is((select string_agg(name, ', ') from public.courses), 'Test English', 'and the parent no longer sees the school class');

-- Who is under 70 ----------------------------------------------------------------------
select pg_temp.be_owner();
delete from public.grades where course_id in (pg_temp.id('math'), pg_temp.id('english'), pg_temp.id('art'));
insert into public.course_students values (pg_temp.id('yusuf'), pg_temp.id('math'));
insert into public.grades (student_id, course_id, day, grade, percent_complete) values
  (pg_temp.id('yusuf'),  pg_temp.id('math'),    private.school_today() - 9, 90,   null),
  (pg_temp.id('yusuf'),  pg_temp.id('math'),    private.school_today() - 2, 69.9, null),
  (pg_temp.id('yusuf'),  pg_temp.id('math'),    private.school_today() - 1, null, 30),
  (pg_temp.id('yusuf'),  pg_temp.id('english'), private.school_today() - 9, 40,   null),
  (pg_temp.id('yusuf'),  pg_temp.id('english'), private.school_today() - 2, 70,   null),
  (pg_temp.id('dawud'),  pg_temp.id('math'),    private.school_today() - 2, 0,    null);
select pg_temp.sign_in('admin');
select is(pg_temp.low(), 'Dawud Test maths 0.0, Yusuf Test maths 69.9', 'an admin is told whose last grade is under 70, also when something else was entered since, and not who is back at 70');
select is(pg_temp.try_as(name, 'select * from public.low_grades()'), '42501', name || ' gets no answer')
from unnest(array['teacher_a', 'mother', 'former_admin']) as name;
select pg_temp.be_owner();
update public.students set left_on = private.school_today() where id = pg_temp.id('dawud');
delete from public.course_students where student_id = pg_temp.id('yusuf') and course_id = pg_temp.id('math');
select pg_temp.sign_in('admin');
select is(pg_temp.low(), 'nobody', 'nobody who has left the school or the school class is in it');

-- Nothing else tells ---------------------------------------------------------------------
select pg_temp.be_owner();
select is((select count(*) from public.messages where student_id in (pg_temp.id('yusuf'), pg_temp.id('maryam'), pg_temp.id('dawud'))),
  0::bigint, 'no message goes out about a grade, high or low');

-- Somebody goes ----------------------------------------------------------------------------
update public.grades set recorded_by = pg_temp.id('teacher_b') where student_id in (pg_temp.id('yusuf'), pg_temp.id('dawud'));
delete from auth.users where id = pg_temp.id('teacher_b');
select is((select count(*) from public.grades where student_id in (pg_temp.id('yusuf'), pg_temp.id('dawud')) and recorded_by is null), 6::bigint,
  'the grades stay when the login of the teacher who entered them is deleted');
delete from public.students where id = pg_temp.id('yusuf');
select is((select count(*) from public.grades where student_id = pg_temp.id('yusuf')), 0::bigint, 'and go with a student who is deleted for good');

select * from finish();
rollback;
