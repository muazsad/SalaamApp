-- Parents reporting an absence (section 18 of the spec, migration 0015): who may report, take back and decide,
-- what a second try does, and what a decision changes in the attendance.
begin;
\ir helpers.psql
select plan(85);

select pg_temp.be_owner();
update public.school_settings set school_days = '{1,2,3,4,5,6,7}';
delete from public.school_breaks;
delete from public.absence_reports;
delete from public.attendance where day >= private.school_today() - 3;
delete from public.messages;

/** Does something as someone, and says "fine" or the code of the error. */
create function pg_temp.try_as(name text, command text) returns text language plpgsql as $$
begin
  perform pg_temp.sign_in(name);
  execute command;
  return 'fine';
exception when others then
  return sqlstate;
end $$;
/** The days count from today. */
create function pg_temp.report(who text, report text, student text, first_in integer, last_in integer, why text default 'Fever') returns text language sql as $$
  select pg_temp.try_as(who, format('select public.report_absence(%L, %L, %L, %L, %L)', pg_temp.id(report), pg_temp.id(student),
    private.school_today() + first_in, private.school_today() + last_in, why));
$$;
create function pg_temp.take_back(who text, report text) returns text language sql as $$
  select pg_temp.try_as(who, format('select public.take_back_absence(%L)', pg_temp.id(report)));
$$;
create function pg_temp.decide(who text, report text, seen text, answer text) returns text language sql as $$
  select pg_temp.try_as(who, format('select public.decide_absence(%L, %L, %L)', pg_temp.id(report), seen, answer));
$$;
/** "0 to 2, Fever, waiting" */
create function pg_temp.says(report text) returns text language sql security definer as $$
  select format('%s to %s, %s, %s', first_day - private.school_today(), last_day - private.school_today(), reason, status)
  from public.absence_reports where id = pg_temp.id(report);
$$;
create function pg_temp.marked(student text, days_ago integer default 0) returns text language sql security definer as $$
  select a.status || coalesce(' by ' || st.display_name, '') from public.attendance a left join public.staff st on st.profile_id = a.marked_by
  where a.student_id = pg_temp.id(student) and a.day = private.school_today() - days_ago;
$$;
create function pg_temp.mark(student text, how public.attendance_status, days_ago integer default 0) returns void language plpgsql as $$
begin
  perform pg_temp.sign_in(case student when 'dawud' then 'teacher_b' else 'teacher_a' end);
  insert into public.attendance (student_id, day, status) values (pg_temp.id(student), private.school_today() - days_ago, how)
  on conflict (student_id, day) do update set status = excluded.status;
  perform pg_temp.be_owner();
end $$;

-- Who may report --------------------------------------------------------------------
select is(pg_temp.report('mother', 'one', 'yusuf', 0, 0, '  Fever '), 'fine', 'a parent reports an absence');
select is(pg_temp.says('one'), '0 to 0, Fever, waiting', 'and it waits for an admin');
select is(pg_temp.report(who, 'other', 'yusuf', 5, 5), '42501', who || ' is not a parent of this child')
from unnest(array['other_parent', 'teacher_a', 'admin']) as who;
select is(pg_temp.report('teacher_a', 'dawuds', 'dawud', 0, 0), 'fine', 'a teacher can, for their own child');
select pg_temp.sign_out();
select throws_ok($$ select public.report_absence(gen_random_uuid(), gen_random_uuid(), current_date, current_date, 'x') $$, '42501', null, 'signed out, nobody can');
select pg_temp.be_owner();

-- Which days
select is(pg_temp.report('mother', 'other', 'yusuf', -1, 0), '22023', 'refused: yesterday');
select is(pg_temp.report('mother', 'other', 'yusuf', 3, 2), '22023', 'refused: an end before the start');
select is(pg_temp.report('mother', 'other', 'yusuf', 3, 61), '22023', 'refused: more than 60 days ahead');
select is(pg_temp.report('mother', 'other', 'yusuf', 3, 60, ' '), '23514', 'refused: no reason');
select is(pg_temp.report('mother', 'other', 'yusuf', 3, 60, repeat('x', 201)), '23514', 'refused: a very long one');
update public.students set left_on = private.school_today() + 2 where id = pg_temp.id('yusuf');
select is(pg_temp.report('mother', 'other', 'yusuf', 2, 2), '22023', 'refused: a day after the child has left');
select pg_temp.be_owner();
update public.students set left_on = null where id = pg_temp.id('yusuf');

-- The same report again, and two parents -------------------------------------------------
select is(pg_temp.report('mother', 'one', 'yusuf', 0, 0), 'fine', 'sent again after the answer got lost');
select is(pg_temp.report('mother', 'one', 'yusuf', 0, 2, 'Flu'), 'fine', 'or sent again with a correction');
select is(pg_temp.says('one'), '0 to 2, Flu, waiting', 'it is one report, as it was sent last');
select is(pg_temp.report('father', 'two', 'yusuf', 2, 4), 'CP003', 'the other parent is told that one of the days is reported already');
select is(pg_temp.report('father', 'one', 'yusuf', 0, 0), '42501', 'and cannot change the first report');
select is(pg_temp.report('father', 'two', 'yusuf', 3, 4), 'fine', 'the days after it are another report');
select is(pg_temp.report('mother', 'one', 'yusuf', 0, 3), 'CP003', 'into which the first cannot be stretched');
select pg_temp.be_owner();
select is((select count(*) from public.absence_reports where student_id = pg_temp.id('yusuf')), 2::bigint, 'so there are two');

-- Who reads them -------------------------------------------------------------------------
create function pg_temp.reads(name text) returns bigint language plpgsql as $$
begin
  perform pg_temp.sign_in(name);
  return (select count(*) from public.absence_reports);
end $$;
select is(pg_temp.reads(name), many::bigint, name || ' reads ' || many)
from (values ('mother', 2), ('father', 2), ('other_parent', 0), ('teacher_a', 3), ('teacher_b', 1), ('former_admin', 0), ('admin', 3)) as readers (name, many);
select pg_temp.sign_in('mother');
select throws_ok($$ update public.absence_reports set status = 'excused' $$, '42501', null, 'a parent cannot excuse their own child');
select throws_ok($$ insert into public.absence_reports (id, student_id, first_day, last_day, reason, status) select gen_random_uuid(), student_id, first_day - 9, last_day - 9, reason, 'excused' from public.absence_reports $$, '42501', null, 'not with a new row either');

-- The decision ------------------------------------------------------------------------------
select is(pg_temp.decide(who, 'one', 'waiting', 'excused'), '42501', who || ' cannot decide')
from unnest(array['mother', 'teacher_a', 'former_admin']) as who;
select pg_temp.be_owner();
select is(pg_temp.decide('admin', 'one', 'waiting', 'waiting'), '22023', 'waiting is no decision');
select is(pg_temp.decide('admin', 'one', 'waiting', 'excused'), 'fine', 'an admin excuses it');
select pg_temp.be_owner();
select is(pg_temp.marked('yusuf'), 'excused by Test Admin', 'and the student is marked as excused today');
select is((select count(*) from public.attendance where student_id = pg_temp.id('yusuf') and day > private.school_today()), 0::bigint, 'nothing is marked for the days to come');
select is(pg_temp.decide('second_admin', 'one', 'waiting', 'excused'), 'fine', 'the same decision again is fine');
select is(pg_temp.decide('second_admin', 'one', 'waiting', 'not_excused'), 'CP004', 'another one, by someone who saw it waiting, is not');
select is(pg_temp.decide('second_admin', 'one', 'excused', 'not_excused'), 'fine', 'someone who saw the decision can change it');
select pg_temp.be_owner();
select is(pg_temp.marked('yusuf'), 'excused by Test Admin', 'which leaves the attendance alone');
select is(pg_temp.report('father', 'again', 'yusuf', 1, 1), 'fine', 'a day that was not excused can be reported again');
select is(pg_temp.report('mother', 'one', 'yusuf', 0, 2, 'Flu'), 'fine', 'a late second try of the first report changes nothing');
select is(pg_temp.report('mother', 'one', 'yusuf', 0, 2, 'Cold'), 'CP004', 'and a correction comes too late');

-- A student who is marked already
select pg_temp.mark('dawud', 'absent', 1), pg_temp.mark('dawud', 'late', 2), pg_temp.mark('dawud', 'absent', 3), pg_temp.mark('dawud', 'absent');
update public.absence_reports set first_day = private.school_today() - 2, last_day = private.school_today() + 1 where id = pg_temp.id('dawuds');
select isnt((select count(*) from public.messages where student_id = pg_temp.id('dawud')), 0::bigint, 'an absence that was only reported is alerted all the same, above all to the admins');
select is(pg_temp.decide('admin', 'dawuds', 'waiting', 'excused'), 'fine', 'after a few days');
select pg_temp.be_owner();
select is(concat_ws(', ', pg_temp.marked('dawud'), pg_temp.marked('dawud', 1), pg_temp.marked('dawud', 2), pg_temp.marked('dawud', 3)),
  'excused by Test Admin, excused by Test Admin, late by Test Teacher B, absent by Test Teacher B', 'the absences of those days become excused, and nothing else');
select is((select count(*) from public.messages where student_id = pg_temp.id('dawud') and kind <> 'absence_decision'), 0::bigint, 'and nobody is alerted');

-- A day on which the student does not come
select is(pg_temp.report('other_parent', 'maryams', 'maryam', 0, 0), 'fine', 'a third child');
select pg_temp.be_owner();
insert into public.school_breaks (name, starts_on, ends_on) values ('Test break', private.school_today(), private.school_today());
select is(pg_temp.decide('admin', 'maryams', 'waiting', 'excused'), 'fine', 'is excused on a day off');
select pg_temp.be_owner();
select is(pg_temp.marked('maryam'), null, 'when there is no attendance');
delete from public.school_breaks;

-- Each of these starts without attendance and without reports about Maryam.
create function pg_temp.start_again() returns void language sql security definer as $$
  delete from public.absence_reports where student_id = pg_temp.id('maryam');
  delete from public.attendance where student_id = pg_temp.id('maryam') and day = private.school_today();
$$;
select pg_temp.start_again();
select is(pg_temp.report('other_parent', 'maryams', 'maryam', 1, 3) || pg_temp.decide('admin', 'maryams', 'waiting', 'excused'), 'finefine', 'from tomorrow');
select pg_temp.be_owner();
select is(pg_temp.marked('maryam'), null, 'says nothing about today');

select pg_temp.start_again();
insert into public.schedules (id, name, days, starts_at) values (pg_temp.id('other days'), 'Test other days', array[extract(isodow from private.school_today())::integer % 7 + 1]::smallint[], '08:00');
update public.students set schedule_id = pg_temp.id('other days') where id = pg_temp.id('maryam');
select is(pg_temp.report('other_parent', 'maryams', 'maryam', 0, 3) || pg_temp.decide('admin', 'maryams', 'waiting', 'excused'), 'finefine', 'by someone who does not come today');
select pg_temp.be_owner();
select is(pg_temp.marked('maryam'), null, 'so there is nothing to excuse today');
update public.students set schedule_id = null where id = pg_temp.id('maryam');

select pg_temp.start_again();
select pg_temp.mark('maryam', 'present');
select is(pg_temp.report('other_parent', 'maryams', 'maryam', 0, 0) || pg_temp.decide('admin', 'maryams', 'waiting', 'excused'), 'finefine', 'by someone who came all the same');
select pg_temp.be_owner();
select is(pg_temp.marked('maryam'), 'present by Test Teacher A', 'and stays present');

select pg_temp.start_again();
select pg_temp.mark('maryam', 'absent');
select is(pg_temp.report('other_parent', 'maryams', 'maryam', 0, 0) || pg_temp.decide('admin', 'maryams', 'waiting', 'not_excused'), 'finefine', 'not excused');
select pg_temp.be_owner();
select is(pg_temp.marked('maryam'), 'absent by Test Teacher A', 'stays absent');

select pg_temp.start_again();
select is(pg_temp.report('other_parent', 'maryams', 'maryam', 0, 0) || pg_temp.take_back('other_parent', 'maryams'), 'finefine', 'a report for today can be taken back while it waits');

-- Taking it back ------------------------------------------------------------------------------
select is(pg_temp.take_back('other_parent', 'two'), '42501', 'another parent cannot take it back');
select is(pg_temp.take_back('mother', 'two'), 'fine', 'either parent of the child can');
select is(pg_temp.take_back('mother', 'two'), 'fine', 'twice does no harm');
select is(pg_temp.decide('admin', 'two', 'waiting', 'excused'), 'P0002', 'an admin who still sees it is told');
select is(pg_temp.take_back('mother', 'one'), 'CP004', 'not once the school has decided');
select is(pg_temp.report('mother', 'later', 'yusuf', 9, 9), 'fine', 'a day to come');
select is(pg_temp.decide('admin', 'later', 'waiting', 'excused'), 'fine', 'that was excused');
select is(pg_temp.take_back('mother', 'later'), 'fine', 'can still be taken back');

-- Who is told about the absence ---------------------------------------------------------------
-- The parent who reported it is not. Yusuf has two parents.
select pg_temp.be_owner();
create function pg_temp.new_morning() returns void language sql security definer as $$
  delete from public.absence_reports where student_id = pg_temp.id('yusuf');
  delete from public.attendance where student_id = pg_temp.id('yusuf') and day = private.school_today();
  delete from public.messages;
$$;
/** The sender comes by when everything is due, and sends it. Says which parents hear of an absence now. */
create function pg_temp.told() returns text language plpgsql as $$
declare
  answer text;
begin
  perform pg_temp.be_server();
  update public.messages set send_after = now() - interval '1 minute' where sent_at is null and send_after < 'infinity';
  with taken as (select * from public.claim_due_messages(100))
  select string_agg(case t.profile_id when pg_temp.id('mother') then 'mother' when pg_temp.id('father') then 'father' end, ' ' order by t.profile_id = pg_temp.id('mother'))
  into answer from taken t where t.kind = 'absence';
  update public.messages set sent_at = now() where attempts > 0 and sent_at is null;
  perform pg_temp.be_owner();
  return coalesce(answer, 'nobody');
end $$;

select pg_temp.new_morning();
select is(pg_temp.report('mother', 'ill', 'yusuf', 0, 0), 'fine', 'a mother reports an absence');
select pg_temp.mark('yusuf', 'absent');
select is((select count(*) from public.messages where kind = 'absence_review' and day = private.school_today()) > 0, true, 'the admins hear that the child is absent');
select is(pg_temp.told(), 'father', 'and so does the other parent, but not the one who reported it');
select is(pg_temp.told(), 'nobody', 'also later');
select is(pg_temp.take_back('mother', 'ill'), 'fine', 'she takes it back');
select is(pg_temp.told(), 'mother', 'then she is told');

select pg_temp.new_morning();
select pg_temp.mark('yusuf', 'absent');
select is(pg_temp.report('mother', 'ill', 'yusuf', 0, 2) || pg_temp.told(), 'finefather', 'the same when the report comes after the teacher marked the absence');
select is(pg_temp.decide('admin', 'ill', 'waiting', 'not_excused') || pg_temp.told(), 'finenobody', 'she still knows when it is not excused');

select pg_temp.new_morning();
select pg_temp.mark('yusuf', 'absent');
select is(pg_temp.report('mother', 'ill', 'yusuf', 0, 2) || pg_temp.report('mother', 'ill', 'yusuf', 1, 2) || pg_temp.told(), 'finefinefather mother', 'a report that was corrected to other days says nothing about today');

select pg_temp.new_morning();
select pg_temp.mark('yusuf', 'absent');
select is(pg_temp.told(), 'father mother', 'without a report both are told');
select is(pg_temp.report('mother', 'ill', 'yusuf', 0, 0), 'fine', 'a report after that');
select pg_temp.mark('yusuf', 'present');
select is(pg_temp.told(), 'nobody', 'and then both hear that the child is at school');
select pg_temp.mark('yusuf', 'absent');
select is(pg_temp.told(), 'father mother', 'so a new absence reaches both, although she had reported one');

select pg_temp.new_morning();
select pg_temp.report('mother', 'ill', 'yusuf', 0, 0);
select pg_temp.be_owner();
update public.absence_reports set first_day = first_day - 1 where id = pg_temp.id('ill');
insert into public.messages (profile_id, student_id, day, kind, title, body)
values (pg_temp.id('mother'), pg_temp.id('yusuf'), private.school_today() - 1, 'absence', 'Old', 'Old');
select is(pg_temp.told(), 'mother', 'an alert of yesterday does not wait for ever: the sender takes it, and puts it aside');

select pg_temp.new_morning();
select pg_temp.start_again();
insert into public.guardians (profile_id, student_id) values (pg_temp.id('mother'), pg_temp.id('maryam'));
select pg_temp.report('mother', 'ill', 'yusuf', 0, 0);
select pg_temp.mark('maryam', 'absent');
select is(pg_temp.told(), 'mother', 'a report about one child says nothing about a brother or sister');

-- A login that is removed leaves the report. A student takes it along.
select pg_temp.be_owner();
delete from auth.users where id = pg_temp.id('mother');
select is(pg_temp.says('ill'), '0 to 0, Fever, waiting', 'a report stays without the parent');
delete from public.students where id = pg_temp.id('yusuf');
select is(pg_temp.says('ill'), null, 'and goes with the student');

select * from finish();
rollback;
