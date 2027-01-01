-- Migration 0006: a save that counts once, deleting a lesson, and when each juz was last heard.
begin;
\ir helpers.psql
select plan(42);

create function pg_temp.save(student text, day date, kind public.recitation_kind, portion jsonb, slot integer default 1, next jsonb default null)
returns uuid language sql as $$
  select public.save_recitation(pg_temp.id(student), day, kind, slot::smallint, portion, 1::smallint, 'good', null, next);
$$;
create function pg_temp.lesson(student text, on_day date, which public.recitation_kind, dhor integer default 1) returns uuid
language sql security definer as $$
  select id from public.recitations where student_id = pg_temp.id(student) and day = on_day and kind = which and slot = dhor;
$$;
create function pg_temp.remove(student text, day date, kind public.recitation_kind, slot integer default 1, put_back jsonb default null)
returns void language sql as $$
  select public.delete_recitation(pg_temp.id(student), pg_temp.lesson(student, day, kind, slot), put_back);
$$;
create function pg_temp.kept(student text, on_day date) returns text language sql as $$
  select coalesce(string_agg(kind || ' ' || slot, ', ' order by kind, slot), 'nothing') from public.recitations
  where student_id = pg_temp.id(student) and day = on_day;
$$;
create function pg_temp.next_sabaq(student text) returns text language sql as $$
  select concat_ws(' ', start_surah, start_ayah, end_surah, end_ayah, is_repeat) from public.next_portions
  where student_id = pg_temp.id(student) and kind = 'sabaq';
$$;
-- Says how it went: "fine", or the code of the error.
create function pg_temp.try(command text) returns text language plpgsql as $$
begin
  execute command;
  return 'fine';
exception when others then
  return sqlstate;
end $$;

-- Deleting today's lesson ----------------------------------------------------------
select pg_temp.sign_in('teacher_a');
select pg_temp.save('yusuf', private.school_today(), 'dhor', '{"juz": 2, "quarters": [1, 2]}', 1);
select pg_temp.save('yusuf', private.school_today(), 'dhor', '{"juz": 1, "quarters": [1, 2, 3, 4]}', 2);
select pg_temp.save('yusuf', private.school_today() - 1, 'sabaq', '{"start_surah": 4, "start_ayah": 70, "end_surah": 4, "end_ayah": 74, "lines": 8}');
select pg_temp.be_owner();
update public.recitations set updated_at = now() - interval '1 hour';
select pg_temp.sign_in('teacher_a');

select pg_temp.remove('yusuf', private.school_today(), 'sabaq', 1, '{"start_surah": 4, "start_ayah": 75, "end_surah": 4, "end_ayah": 76}');
select is(pg_temp.kept('yusuf', private.school_today()), 'dhor 1, dhor 2', 'a teacher deletes one lesson, and only that one');
select is((select count(*) from public.recitation_mistakes m where not exists (select from public.recitations r where r.id = m.recitation_id)),
  0::bigint, 'its mistake count goes with it');
select is(pg_temp.next_sabaq('yusuf'), '4 75 4 76 f', 'the deleted portion is next again');
select is((select count(*) from public.recitations where student_id = pg_temp.id('yusuf') and day = private.school_today() and updated_at = now()),
  2::bigint, 'the other lessons of that day say that something changed, so the daily record waits');
select is((select updated_at from public.recitations where student_id = pg_temp.id('yusuf') and day = private.school_today() - 1),
  now() - interval '1 hour', 'the lessons of another day do not');
select pg_temp.be_owner();
select is((select count(*) from public.recitations where student_id in (pg_temp.id('maryam'), pg_temp.id('dawud')) and updated_at = now()),
  0::bigint, 'and neither do those of another student');
select is((select status::text from public.attendance where student_id = pg_temp.id('yusuf') and day = private.school_today()),
  'present', 'attendance stays as it was');
select pg_temp.sign_in('teacher_a');

select pg_temp.remove('yusuf', private.school_today(), 'dhor', 2);
select is(pg_temp.kept('yusuf', private.school_today()), 'dhor 1', 'the second dhor can go without the first');
select is((select count(*) from public.next_portions where student_id = pg_temp.id('yusuf') and kind = 'dhor'), 0::bigint,
  'with nothing to put back, what is next stays as it is');

-- All or nothing.
select is(pg_temp.try($$ select pg_temp.remove('yusuf', private.school_today(), 'dhor', 1, '{"juz": 31, "quarters": [1]}') $$), '23514',
  'refused: a portion that cannot be right');
select is(pg_temp.kept('yusuf', private.school_today()), 'dhor 1', 'and then the lesson is still there');

-- Deleting a past lesson
select pg_temp.remove('yusuf', private.school_today() - 1, 'sabaq', 1, '{"start_surah": 4, "start_ayah": 70}');
select is(pg_temp.kept('yusuf', private.school_today() - 1), 'nothing', 'a past lesson can be deleted');
select is(pg_temp.next_sabaq('yusuf'), '4 75 4 76 f', 'that never touches what is next');

-- Sent twice, because the answer to the first one got lost ------------------------------
create temporary table remembered (name text primary key, id uuid);
grant all on remembered to authenticated;
create function pg_temp.save_once(press text, last_ayah integer, result public.recitation_result default 'good') returns uuid language sql as $$
  select public.save_recitation(pg_temp.id('yusuf'), private.school_today(), 'sabaq', 1::smallint,
    jsonb_build_object('start_surah', 4, 'start_ayah', 75, 'end_surah', 4, 'end_ayah', last_ayah, 'lines', 6), 2::smallint, result, null,
    jsonb_build_object('start_surah', 4, 'start_ayah', last_ayah + 1), pg_temp.id(press));
$$;
create function pg_temp.sabaq() returns text language sql as $$
  select coalesce((select end_ayah || ' ' || result from public.recitations
    where student_id = pg_temp.id('yusuf') and day = private.school_today() and kind = 'sabaq'), 'nothing') || ', next ' || pg_temp.next_sabaq('yusuf');
$$;
insert into remembered select 'first', pg_temp.save_once('press 1', 80);
select is(pg_temp.save_once('press 1', 80), (select id from remembered where name = 'first'), 'a save that is sent again answers with the same record');
select is(pg_temp.sabaq(), '80 good, next 4 81 f', 'and changes nothing');
select pg_temp.sign_in('admin');
select pg_temp.save_once('press 2', 90, 'mistakes');
select pg_temp.sign_in('teacher_a');
select pg_temp.save_once('press 1', 80);
select is(pg_temp.sabaq(), '90 mistakes, next 4 91 f', 'a save that is sent again never undoes a newer correction, or what it set as next');
select is(pg_temp.lesson('yusuf', private.school_today(), 'sabaq'), (select id from remembered where name = 'first'), 'a corrected record keeps its id');
select public.delete_recitation(pg_temp.id('yusuf'), (select id from remembered where name = 'first'), '{"start_surah": 4, "start_ayah": 75}');
select pg_temp.save_once('press 1', 80);
select is(pg_temp.sabaq(), 'nothing, next 4 75 f', 'a save that is sent again never brings back a deleted lesson');
select pg_temp.sign_in('admin');
select pg_temp.save_once('press 3', 85);
select pg_temp.sign_in('teacher_a');
select is(pg_temp.try($$
  select public.delete_recitation(pg_temp.id('yusuf'), (select id from remembered where name = 'first'), '{"start_surah": 4, "start_ayah": 75}')
$$), 'fine', 'a deletion that is sent again is no error');
select is(pg_temp.sabaq(), '85 good, next 4 86 f', 'and never takes away a lesson that was recorded since, or what is next');
-- A save that failed was not done, so the same press can be tried again.
select is(pg_temp.try($$ select pg_temp.save_once('press 4', 999) $$), '23514', 'refused: an ayah that does not exist');
select pg_temp.save_once('press 4', 86);
select is(pg_temp.sabaq(), '86 good, next 4 87 f', 'a save that failed can be sent again');
select throws_ok('select * from private.saves', '42501', null, 'nobody can read which saves were done');
select throws_ok('insert into private.saves (id) values (gen_random_uuid())', '42501', null, 'or write there');
select pg_temp.be_owner();
update private.saves set saved_at = now() - interval '8 days' where id = pg_temp.id('press 1');
select pg_temp.sign_in('teacher_a');
select pg_temp.save_once('press 5', 87);
select pg_temp.be_owner();
select is((select count(*) from private.saves where id in (pg_temp.id('press 1'), pg_temp.id('press 5'))), 1::bigint, 'they are forgotten after a week');
select pg_temp.sign_in('teacher_a');
select pg_temp.remove('yusuf', private.school_today(), 'sabaq');

-- Who may delete ---------------------------------------------------------------------
select pg_temp.sign_in('mother');
select is(pg_temp.try($$ select pg_temp.remove('yusuf', private.school_today(), 'dhor') $$), '42501', 'refused: a parent, for their own child');
select is(pg_temp.try($$ select pg_temp.remove('maryam', private.school_today(), 'sabaq') $$), '42501', 'refused: a parent, for another child');
select pg_temp.sign_in('teacher_b');
select is(pg_temp.try($$ select pg_temp.remove('yusuf', private.school_today(), 'dhor') $$), '42501', 'refused: a teacher of another class');
select pg_temp.sign_in('teacher_a');
select is(pg_temp.try($$ select pg_temp.remove('dawud', private.school_today(), 'sabaq') $$), '42501',
  'refused: a teacher, for their own child in another class');
select pg_temp.sign_in('former_admin');
select is(pg_temp.try($$ select pg_temp.remove('yusuf', private.school_today(), 'dhor') $$), '42501', 'refused: an admin who is no longer active');
select pg_temp.be_owner();
select is(pg_temp.kept('yusuf', private.school_today()) || ', ' || pg_temp.kept('maryam', private.school_today()) || ', ' || pg_temp.kept('dawud', private.school_today()),
  'dhor 1, sabaq 1, sabaq 1', 'nothing that was refused is gone');
select pg_temp.sign_in('admin');
select is(pg_temp.try($$ select pg_temp.remove('dawud', private.school_today(), 'sabaq') $$), 'fine', 'an admin can, in every class');

-- When each juz was last heard ---------------------------------------------------------
select pg_temp.be_owner();
delete from public.recitations;
select pg_temp.sign_in('teacher_a');
select pg_temp.save('yusuf', private.school_today() - back, 'dhor', jsonb_build_object('juz', juz, 'quarters', '[1]'::jsonb), slot)
from (values (9, 2, 1), (6, 2, 1), (2, 2, 1), (2, 1, 2), (0, 2, 1)) as made (back, juz, slot);
select pg_temp.save('yusuf', private.school_today() - 4, 'juz_test', '{"juz": 1, "quarters": [1, 2, 3, 4]}');
select pg_temp.save('yusuf', private.school_today() - 1, 'sabaq_para', '{"juz": 5, "page_from": 82, "page_to": 89}');
select pg_temp.save('maryam', private.school_today() - 3, 'dhor', '{"juz": 2, "quarters": [1]}');
select pg_temp.sign_in('teacher_b');
select pg_temp.save('dawud', private.school_today() - 5, 'dhor', '{"juz": 2, "quarters": [1]}');

-- "2: 0 2" means Juz 2, today and two days ago.
create function pg_temp.heard(class text, day date default private.school_today(), student text default null) returns text language sql as $$
  select coalesce(string_agg(name || ' ' || times, '; ' order by name), 'nothing') from (
    select s.full_name as name, h.student_id, string_agg(juz || ': ' || days, ', ' order by juz) as times
    from public.juz_heard(pg_temp.id(class), day, pg_temp.id(student)) h
    join public.students s on s.id = h.student_id
    cross join lateral (
      select one ->> 'juz' as juz, string_agg((private.school_today() - (one ->> 'day')::date)::text, ' ' order by one ->> 'day' desc) as days
      from jsonb_array_elements(h.heard) as one group by 1
    ) as of_juz
    group by s.full_name, h.student_id
  ) as students;
$$;
select pg_temp.sign_in('teacher_a');
select is(pg_temp.heard('class_a'), 'Maryam 2: 3; Yusuf 1: 2, 2: 0 2',
  'the last time of each juz, from dhor and juz tests, and never from sabaq para. The one before it only when the last was that day');
select is(pg_temp.heard('class_a', private.school_today() - 3), 'Maryam 2: 3; Yusuf 1: 4, 2: 6', 'on an earlier day, only what was heard by then');
select is(pg_temp.heard('class_a', student => 'yusuf'), 'Yusuf 1: 2, 2: 0 2', 'for one student');
select is(pg_temp.heard('class_b', student => 'yusuf'), 'nothing', 'a student is only found in their own class');
select is((select bool_and(exists (select from public.recitations r where r.id = (one ->> 'recitation_id')::uuid and r.juz = (one ->> 'juz')::integer))
  from public.juz_heard(pg_temp.id('class_a'), private.school_today()) h, jsonb_array_elements(h.heard) as one), true,
  'each time names its record, so that the one being corrected can be left out');
select pg_temp.sign_in('teacher_b');
select is(pg_temp.heard('class_a'), 'nothing', 'a teacher learns nothing about another class');
select is(pg_temp.heard('class_b'), 'Dawud 2: 5', 'only about their own');
select pg_temp.sign_in('mother');
select is(pg_temp.heard('class_a'), 'Yusuf 1: 2, 2: 0 2', 'a parent learns only about their own child');
select pg_temp.sign_in('admin');
select is(pg_temp.heard('class_a') || '; ' || pg_temp.heard('class_b'), 'Maryam 2: 3; Yusuf 1: 2, 2: 0 2; Dawud 2: 5', 'an admin, about everyone');
select pg_temp.be_owner();
select is((select count(*) from pg_proc where pronamespace = 'public'::regnamespace and proname in ('save_recitation', 'delete_recitation', 'juz_heard') and prosecdef),
  0::bigint, 'none of the three goes around the access rules');

select * from finish();
rollback;
