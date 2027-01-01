-- Early warnings and school breaks (section 15 of the spec, migration 0010): when each warning comes, what does
-- not count, and who is told.
begin;
\ir helpers.psql
select plan(69);

select pg_temp.be_owner();
-- Every day is a school day here, unless a test says otherwise, so that the days are easy to count.
update public.school_settings set school_days = '{1,2,3,4,5,6,7}';
delete from public.school_breaks;
delete from public.recitations where student_id in (pg_temp.id('yusuf'), pg_temp.id('maryam'), pg_temp.id('dawud'));
update public.students set created_at = now() - interval '300 days' where id in (pg_temp.id('yusuf'), pg_temp.id('maryam'), pg_temp.id('dawud'));
update public.finished_juz set finished_on = private.school_today() - 200 where student_id in (pg_temp.id('yusuf'), pg_temp.id('maryam'), pg_temp.id('dawud'));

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

/** A lesson so many days ago. */
create function pg_temp.heard(student text, which public.recitation_kind, days_ago integer, how public.recitation_result default 'good', the_juz integer default 2, which_slot integer default 1)
returns void language sql security definer as $$
  insert into public.recitations (student_id, day, kind, slot, juz, start_surah, start_ayah, end_surah, end_ayah, lines, page_from, page_to, quarters, result)
  select pg_temp.id(student), private.school_today() - days_ago, which, which_slot,
         case when which <> 'sabaq' then the_juz end,
         case when which = 'sabaq' then 4 end, case when which = 'sabaq' then 1 end, case when which = 'sabaq' then 4 end, case when which = 'sabaq' then 2 end, case when which = 'sabaq' then 5 end,
         case when which = 'sabaq_para' then 1 end, case when which = 'sabaq_para' then 2 end,
         case when which in ('dhor', 'juz_test') then '{1}'::smallint[] end, how;
$$;
create function pg_temp.forget(student text) returns void language sql security definer as $$
  delete from public.recitations where student_id = pg_temp.id(student);
  delete from public.next_portions where student_id = pg_temp.id(student);
$$;

/** What an admin is told about one student: "sabaq 7, juz 2, fails dhor", or "nothing". */
create function pg_temp.told(student text) returns text language plpgsql as $$
declare
  answer text;
begin
  perform pg_temp.sign_in('admin');
  select concat_ws(', ', 'sabaq ' || w.no_sabaq, 'juz ' || nullif(array_to_string(w.unheard, ' '), ''), 'fails ' || nullif(array_to_string(w.fails, ' '), ''))
  into answer from public.early_warnings() w where w.student_id = pg_temp.id(student);
  perform pg_temp.be_owner();
  return coalesce(answer, 'nothing');
end $$;

-- Who is told ---------------------------------------------------------------------
select pg_temp.sign_in('admin');
select is((select count(*) from public.early_warnings() where student_id in (pg_temp.id('yusuf'), pg_temp.id('maryam'), pg_temp.id('dawud'))), 3::bigint, 'an admin is told about every class');
select is(pg_temp.try_as(name, 'select * from public.early_warnings()'), '42501', name || ' gets no answer')
from unnest(array['teacher_a', 'mother', 'former_admin']) as name;
select pg_temp.sign_out();
select is(pg_temp.try('select * from public.early_warnings()'), '42501', 'nor does someone signed out');
select pg_temp.be_owner();

-- No new sabaq ----------------------------------------------------------------------
select pg_temp.heard('yusuf', 'dhor', 1);
select pg_temp.heard('yusuf', 'sabaq', 7);
select is(pg_temp.told('yusuf'), 'nothing', 'a sabaq a week ago: six school days lie in between, and today does not count');
select pg_temp.forget('yusuf');
select pg_temp.heard('yusuf', 'dhor', 1);
select pg_temp.heard('yusuf', 'sabaq', 8);
select is(pg_temp.told('yusuf'), 'sabaq 7', 'seven school days without one');
select pg_temp.sign_in('admin');
select is((select last_sabaq from public.early_warnings() where student_id = pg_temp.id('yusuf')), private.school_today() - 8, 'and when the last one was');
select pg_temp.be_owner();

insert into public.school_breaks (id, name, starts_on, ends_on) values (pg_temp.id('break'), 'Test break', private.school_today() - 3, private.school_today() - 3);
select is(pg_temp.told('yusuf'), 'nothing', 'a break of one day in between does not count');
update public.school_breaks set starts_on = private.school_today() - 30, ends_on = private.school_today() - 8 where id = pg_temp.id('break');
select is(pg_temp.told('yusuf'), 'sabaq 7', 'a break up to the day of the sabaq changes nothing');
update public.school_breaks set ends_on = private.school_today() - 7 where id = pg_temp.id('break');
select is(pg_temp.told('yusuf'), 'nothing', 'one that lasts a day longer does: its last day is in it');
update public.school_breaks set starts_on = private.school_today(), ends_on = private.school_today() + 9 where id = pg_temp.id('break');
select is(pg_temp.told('yusuf'), 'sabaq 7', 'a break that starts today changes nothing, because today never counts');
insert into public.school_breaks (name, starts_on, ends_on) values ('Test longer', private.school_today() - 9, private.school_today() - 1), ('Test inside', private.school_today() - 6, private.school_today() - 5);
select is(pg_temp.told('yusuf'), 'nothing', 'two breaks over each other are as good as one');
delete from public.school_breaks;

update public.school_settings set school_days = array[extract(isodow from private.school_today())]::smallint[];
select is(pg_temp.told('yusuf'), 'nothing', 'days of the week without school do not count');
update public.school_settings set school_days = '{}';
select is(pg_temp.told('yusuf'), 'nothing', 'a school without school days has no warnings about days');
update public.school_settings set school_days = '{1,2,3,4,5,6,7}';

select pg_temp.heard('yusuf', 'sabaq', 2, 'fail');
select is(pg_temp.told('yusuf'), 'nothing', 'a sabaq counts whatever its result');
select pg_temp.forget('yusuf');
select pg_temp.heard('yusuf', 'dhor', 1);
select pg_temp.heard('yusuf', 'sabaq', 20);
insert into public.attendance (student_id, day, status) select pg_temp.id('yusuf'), private.school_today() - n, 'excused' from generate_series(2, 19) as n;
select is(pg_temp.told('yusuf'), 'sabaq 19', 'days on which the student was away do count');
select pg_temp.heard('yusuf', 'sabaq', 0);
select is(pg_temp.told('yusuf'), 'nothing', 'the next sabaq takes the warning away at once');

-- Without any sabaq
select pg_temp.forget('yusuf');
select pg_temp.heard('yusuf', 'dhor', 1);
update public.students set created_at = (private.school_today() - 7)::timestamp at time zone 'America/New_York' where id = pg_temp.id('yusuf');
select is(pg_temp.told('yusuf'), 'nothing', 'a new student has time');
update public.students set created_at = created_at - interval '1 second' where id = pg_temp.id('yusuf');
select is(pg_temp.told('yusuf'), 'sabaq 7', 'for seven school days from the day they were added, by the school''s clock');
select pg_temp.heard('yusuf', 'sabaq', 12);
select is(pg_temp.told('yusuf'), 'sabaq 11', 'an earlier lesson that is filled in later is the one that counts');
update public.students set created_at = now() - interval '300 days' where id = pg_temp.id('yusuf');

-- A juz that was not heard ------------------------------------------------------------
select pg_temp.forget('yusuf');
select pg_temp.heard('yusuf', 'sabaq', 1);
select pg_temp.heard('yusuf', 'dhor', 22);
select is(pg_temp.told('yusuf'), 'nothing', 'a juz heard 21 school days ago is in time');
select pg_temp.forget('yusuf');
select pg_temp.heard('yusuf', 'sabaq', 1);
select pg_temp.heard('yusuf', 'dhor', 23);
select is(pg_temp.told('yusuf'), 'juz 2', 'more than 21 is too long');
insert into public.school_breaks (id, name, starts_on, ends_on) values (pg_temp.id('break'), 'Test break', private.school_today() - 10, private.school_today() - 10);
select is(pg_temp.told('yusuf'), 'nothing', 'a break does not count here either');
delete from public.school_breaks;
select pg_temp.heard('yusuf', 'sabaq_para', 1);
select is(pg_temp.told('yusuf'), 'juz 2', 'sabaq para is not hearing a finished juz');
select pg_temp.heard('yusuf', 'juz_test', 3);
select is(pg_temp.told('yusuf'), 'nothing', 'a juz test is');
delete from public.recitations where student_id = pg_temp.id('yusuf') and kind = 'juz_test';
select pg_temp.heard('yusuf', 'dhor', 3, 'good', 9);
select is(pg_temp.told('yusuf'), 'juz 2', 'another juz does not count for this one, and one that is not finished is not missed');
select pg_temp.heard('yusuf', 'dhor', 3, 'fail', 2, 2);
select is(pg_temp.told('yusuf'), 'nothing', 'a second dhor does, whatever its result');
select pg_temp.forget('yusuf');
select pg_temp.heard('yusuf', 'sabaq', 1);
update public.finished_juz set finished_on = private.school_today() - 22 where student_id = pg_temp.id('yusuf');
select is(pg_temp.told('yusuf'), 'nothing', 'a juz that was never heard counts from when it was marked as finished');
update public.finished_juz set finished_on = private.school_today() - 23 where student_id = pg_temp.id('yusuf');
select is(pg_temp.told('yusuf'), 'juz 2', 'and not for ever');
select pg_temp.heard('yusuf', 'dhor', 60);
update public.finished_juz set finished_on = private.school_today() - 5 where student_id = pg_temp.id('yusuf');
select is(pg_temp.told('yusuf'), 'nothing', 'the same when it was marked after it was last heard');
update public.finished_juz set finished_on = private.school_today() - 200 where student_id = pg_temp.id('yusuf');
insert into public.finished_juz (student_id, juz, finished_on) select pg_temp.id('yusuf'), juz, private.school_today() - 200 from unnest('{30, 1, 7}'::smallint[]) as juz;
select is(pg_temp.told('yusuf'), 'juz 1 2 7 30', 'all of them, in order');

-- A booked test, and a student who has finished everything --------------------------------
select pg_temp.forget('yusuf');
select pg_temp.heard('yusuf', 'dhor', n, 'fail') from unnest(array[40, 41, 42]) as n;
select is(pg_temp.told('yusuf'), 'sabaq 299, juz 1 2 7 30, fails dhor', 'everything at once is one row');
insert into public.next_portions (student_id, kind, juz, quarters, due_on) values (pg_temp.id('yusuf'), 'juz_test', 2, '{1,2,3,4}', private.school_today());
select is(pg_temp.told('yusuf'), 'fails dhor', 'while a juz test is booked for today or later, the first two wait');
update public.next_portions set due_on = private.school_today() - 1 where student_id = pg_temp.id('yusuf');
select is(pg_temp.told('yusuf'), 'sabaq 299, juz 1 2 7 30, fails dhor', 'not for a day that has gone by');
update public.next_portions set due_on = null where student_id = pg_temp.id('yusuf');
select is(pg_temp.told('yusuf'), 'sabaq 299, juz 1 2 7 30, fails dhor', 'or without a day');
update public.next_portions set kind = 'dhor', due_on = private.school_today() where student_id = pg_temp.id('yusuf');
select is(pg_temp.told('yusuf'), 'sabaq 299, juz 1 2 7 30, fails dhor', 'and only for a juz test');
select pg_temp.forget('yusuf');
insert into public.finished_juz (student_id, juz, finished_on) select pg_temp.id('yusuf'), juz, private.school_today() from generate_series(1, 30) as juz on conflict (student_id, juz) do update set finished_on = excluded.finished_on;
select is(pg_temp.told('yusuf'), 'nothing', 'someone who has finished all 30 juz has no new sabaq to recite');
delete from public.finished_juz where student_id = pg_temp.id('yusuf') and juz = 30;
select is(pg_temp.told('yusuf'), 'sabaq 299', 'with 29 there still is one');
delete from public.finished_juz where student_id = pg_temp.id('yusuf');

-- Fails in a row --------------------------------------------------------------------------
select pg_temp.heard('yusuf', 'sabaq', 1, 'fail'), pg_temp.heard('yusuf', 'sabaq', 2, 'fail');
select is(pg_temp.told('yusuf'), 'nothing', 'two Fails are not enough, also for someone who has no more than two');
select pg_temp.heard('yusuf', 'sabaq', 5, 'fail');
select is(pg_temp.told('yusuf'), 'fails sabaq', 'three are, with days in between');
select pg_temp.heard('yusuf', 'sabaq', 3, 'mistakes');
select is(pg_temp.told('yusuf'), 'nothing', 'one that was passed in between breaks the row');
delete from public.recitations where student_id = pg_temp.id('yusuf') and result = 'mistakes';
select pg_temp.heard('yusuf', 'sabaq', 0, 'good');
select is(pg_temp.told('yusuf'), 'nothing', 'and a lesson that is passed ends it');
select pg_temp.forget('yusuf');
select pg_temp.heard('yusuf', 'sabaq', 1);
select pg_temp.heard('yusuf', 'sabaq_para', 1, 'fail'), pg_temp.heard('yusuf', 'dhor', 1, 'fail'), pg_temp.heard('yusuf', 'dhor', 1, 'fail', 3, 2);
select is(pg_temp.told('yusuf'), 'nothing', 'each kind is counted by itself');
select pg_temp.heard('yusuf', 'dhor', 2, 'fail');
select is(pg_temp.told('yusuf'), 'fails dhor', 'and both dhors of a day count');
select pg_temp.heard('yusuf', 'sabaq_para', 2, 'fail'), pg_temp.heard('yusuf', 'sabaq_para', 3, 'fail');
select is(pg_temp.told('yusuf'), 'fails sabaq_para dhor', 'two kinds at once');
select pg_temp.forget('yusuf');
select pg_temp.heard('yusuf', 'sabaq', 1);
select pg_temp.heard('yusuf', 'juz_test', n, 'fail') from unnest(array[1, 2, 3]) as n;
select is(pg_temp.told('yusuf'), 'nothing', 'juz tests do not count');

-- Someone who has left
select pg_temp.forget('dawud');
select isnt(pg_temp.told('dawud'), 'nothing', 'a student without lessons');
update public.students set left_on = private.school_today() where id = pg_temp.id('dawud');
select is(pg_temp.told('dawud'), 'nothing', 'has no warnings any more after leaving the school');

-- And comes back. The days away are left out, like a break.
create function pg_temp.away(from_day integer, back_day integer) returns void language sql security definer as $$
  delete from public.times_away where student_id = pg_temp.id('dawud');
  insert into public.times_away values (pg_temp.id('dawud'), private.school_today() - from_day, private.school_today() - back_day);
$$;
delete from public.finished_juz where student_id = pg_temp.id('dawud');
update public.students set left_on = null where id = pg_temp.id('dawud');
select is((select count(*) from public.times_away), 0::bigint, 'leaving and coming back on one day is no time away');
select pg_temp.heard('dawud', 'sabaq', 40);
update public.students set left_on = private.school_today() - 36 where id = pg_temp.id('dawud');
select pg_temp.sign_in('admin');
update public.students set left_on = null where id = pg_temp.id('dawud');
select is(pg_temp.told('dawud'), 'nothing', 'a student who comes back has no warning at once');
select is((select (left_on, back_on) = (private.school_today() - 36, private.school_today()) from public.times_away), true, 'the time away ends today');
select pg_temp.away(36, 3);
select is(pg_temp.told('dawud'), 'nothing', 'three school days before leaving and three after are six');
select pg_temp.away(36, 4);
select is(pg_temp.told('dawud'), 'sabaq 7', 'and the seventh counts');
insert into public.times_away values (pg_temp.id('yusuf'), private.school_today() - 60, private.school_today());
select is(pg_temp.told('dawud'), 'sabaq 7', 'another student''s time away changes nothing');
select pg_temp.heard('dawud', 'sabaq', 1);
insert into public.finished_juz (student_id, juz, finished_on) values (pg_temp.id('dawud'), 5, private.school_today() - 50);
select pg_temp.away(40, 12);
select is(pg_temp.told('dawud'), 'nothing', 'the same for a juz: 9 and 12 are 21');
select pg_temp.away(40, 13);
select is(pg_temp.told('dawud'), 'juz 5', 'and the 22nd counts');
select is(pg_temp.try_as(name, 'select * from public.times_away'), '42501', name || ' cannot read the times away')
from unnest(array['admin', 'mother']) as name;
select pg_temp.be_owner();

-- Nobody is told by a message ----------------------------------------------------------------
select is((select count(*) from public.messages where student_id in (pg_temp.id('yusuf'), pg_temp.id('maryam'), pg_temp.id('dawud'))), 0::bigint, 'no message goes out');

-- The breaks ------------------------------------------------------------------------------------
create function pg_temp.add(days integer) returns text language sql as $$
  select pg_temp.try(format('insert into public.school_breaks (name, starts_on, ends_on) values (%L, %L, %L)', 'Test', private.school_today(), private.school_today() + days));
$$;
insert into public.school_breaks (id, name, starts_on, ends_on) values (pg_temp.id('break'), 'Test break', private.school_today(), private.school_today());
create function pg_temp.as_someone(name text) returns text language plpgsql as $$
begin
  perform pg_temp.sign_in(name);
  return concat_ws(' ', pg_temp.add(1), pg_temp.rows_changed('update public.school_breaks set name = ''Mine'''),
    pg_temp.rows_changed('delete from public.school_breaks'), (select count(*) from public.school_breaks));
end $$;
select is(pg_temp.as_someone(name), '42501 0 0 1', name || ' can read a break, and not add, change or delete one')
from unnest(array['teacher_a', 'mother']) as name;
select is(pg_temp.as_someone('former_admin'), '42501 0 0 0', 'former_admin can do none of it');
select pg_temp.sign_out();
select is(pg_temp.try('select * from public.school_breaks'), '42501', 'signed out, nobody reads them');
select pg_temp.sign_in('admin');
select is(pg_temp.add(0), 'fine', 'an admin adds a break of one day');
select is(pg_temp.add(-1), '23514', 'refused: one that ends before it starts');
select is(pg_temp.add(367), '23514', 'refused: one of more than a year, which would silence every warning');
select is(pg_temp.try('insert into public.school_breaks (name, starts_on, ends_on) values ('' '', now(), now())'), '23514', 'refused: one without a name');
select is(pg_temp.rows_changed('delete from public.school_breaks'), 2, 'an admin deletes them');

select * from finish();
rollback;
