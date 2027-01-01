-- Messages about reported absences (section 5 of the spec, migration 0017): who is told, when, and that the last
-- message is always the decision that stands. None of them may hold the reason.
begin;
\ir helpers.psql
select plan(71);

select pg_temp.be_owner();
delete from public.absence_reports;
delete from public.messages;

/** Does something as someone, and says "fine" or the code of the error. */
create function pg_temp.try_as(name text, command text) returns text language plpgsql as $$
begin
  perform pg_temp.sign_in(name);
  execute command;
  perform pg_temp.be_owner();
  return 'fine';
exception when others then
  perform pg_temp.be_owner();
  return sqlstate;
end $$;
/** The days count from today. */
create function pg_temp.report(who text, report text, student text, first_in integer default 0, last_in integer default 0) returns text language sql as $$
  select pg_temp.try_as(who, format('select public.report_absence(%L, %L, %L, %L, %L)', pg_temp.id(report), pg_temp.id(student),
    private.school_today() + first_in, private.school_today() + last_in, 'Chickenpox'));
$$;
create function pg_temp.take_back(who text, report text) returns text language sql as $$
  select pg_temp.try_as(who, format('select public.take_back_absence(%L)', pg_temp.id(report)));
$$;
create function pg_temp.decide(who text, report text, seen text, answer text) returns text language sql as $$
  select pg_temp.try_as(who, format('select public.decide_absence(%L, %L, %L)', pg_temp.id(report), seen, answer));
$$;
/** Who has a message of this kind in the queue about this report, such as "admin, second_admin". */
create function pg_temp.told(about text, what text) returns text language sql as $$
  select string_agg(names.name, ', ' order by names.name)
  from public.messages m
  join unnest(array['admin', 'second_admin', 'former_admin', 'mother', 'father', 'other_parent', 'teacher_a', 'teacher_b']) as names (name) on pg_temp.id(names.name) = m.profile_id
  where m.report_id = pg_temp.id(about) and m.kind::text = what;
$$;
/** What the parent's message says, and how far the sender is with it. */
create function pg_temp.decision(about text) returns text language sql as $$
  select format('%s. %s tries%s', substring(title from 'absence .*$'), attempts, case when sent_at is null then '' else ', sent' end)
  from public.messages where report_id = pg_temp.id(about) and kind::text = 'absence_decision';
$$;
/** The sender picks up everything that is due in this many minutes, and sends it when it can. Says how many of a kind it took. */
create function pg_temp.sender(minutes numeric, what text, sends boolean default true) returns bigint language plpgsql as $$
declare
  taken bigint;
begin
  update public.messages set send_after = send_after - minutes * interval '1 minute' where sent_at is null;
  perform pg_temp.be_server();
  with due as (select * from public.claim_due_messages(100)) select count(*) filter (where kind::text = what) into taken from due;
  if sends then
    update public.messages set sent_at = now() where attempts > 0 and sent_at is null;
  end if;
  perform pg_temp.be_owner();
  return taken;
end $$;
create function pg_temp.admins() returns bigint language sql as $$ select count(*) from public.staff where is_admin and is_active $$;

-- A parent reports ---------------------------------------------------------------------------------
select is(pg_temp.report('mother', 'one', 'yusuf'), 'fine', 'a mother reports an absence');
select is(pg_temp.told('one', 'absence_report'), 'admin, second_admin', 'the active admins are told, and a former one is not');
select is((select count(*) from public.messages), pg_temp.admins(), 'nobody else, also not the other parent or the teacher');
select is((select array_agg(distinct send_after - now()) from public.messages), array[interval '2 minutes'], 'after two minutes');
select is((select string_agg(distinct title || '. ' || body, '') from public.messages), 'Absence reported for Yusuf. Open the app to see the days and to answer.', 'in these words');
select is(pg_temp.report('mother', 'one', 'yusuf') || pg_temp.report('mother', 'one', 'yusuf', 0, 2), 'finefine', 'sent again, and sent again with other days');
select is((select count(*) from public.messages), pg_temp.admins(), 'it is one notice for each admin');
select is(pg_temp.sender(1.9, 'absence_report'), 0::bigint, 'not before the two minutes are over');
select is(pg_temp.sender(0.1, 'absence_report'), pg_temp.admins(), 'then it goes out');
select is(pg_temp.report('mother', 'one', 'yusuf', 1, 2), 'fine', 'other days after that');
select is(pg_temp.sender(600, 'absence_report'), 0::bigint, 'do not tell the admins again');
select is(pg_temp.report('mother', 'two', 'yusuf', 40, 40) || pg_temp.report('father', 'three', 'yusuf', 41, 41), 'finefine', 'more reports for the same child, weeks ahead');
select is(pg_temp.sender(2, 'absence_report'), 2 * pg_temp.admins(), 'are news of their own');

-- A report that is refused tells nobody
select is(pg_temp.report('father', 'late', 'yusuf', 1, 1), 'CP003', 'a day that is reported already');
select is(pg_temp.report('other_parent', 'late', 'yusuf', 9, 9), '42501', 'a child of someone else');
select is(pg_temp.told('late', 'absence_report'), null, 'tell nobody');

-- Taken back before the notice went out
select is(pg_temp.report('mother', 'slip', 'yusuf', 9, 9) || pg_temp.take_back('father', 'slip'), 'finefine', 'taken back at once');
select is(pg_temp.told('slip', 'absence_report'), null, 'no admin hears of it');

-- An admin who is the parent
insert into public.guardians (profile_id, student_id) values (pg_temp.id('admin'), pg_temp.id('maryam'));
select is(pg_temp.report('admin', 'own', 'maryam'), 'fine', 'an admin reports an absence of their own child');
select is(pg_temp.told('own', 'absence_report'), 'second_admin', 'and only the others are told');
select is(pg_temp.decide('admin', 'own', 'waiting', 'excused'), 'fine', 'decides about it as well');
select is((select count(*) from public.messages where report_id = pg_temp.id('own')), 0::bigint, 'and is not told of that, and nobody has to answer any more');
select is(pg_temp.decide('second_admin', 'own', 'excused', 'not_excused'), 'fine', 'another admin decides something else');
select is(pg_temp.told('own', 'absence_decision'), 'admin', 'which the parent does hear');
select is(pg_temp.decide('admin', 'own', 'not_excused', 'excused'), 'fine', 'unless they change it back in time');
select is(pg_temp.told('own', 'absence_decision'), null, 'because it is not true any more');
select is(pg_temp.report('other_parent', 'maryams', 'maryam', 5, 5), 'fine', 'the other parent of that child reports one');
select is(pg_temp.told('maryams', 'absence_report'), 'admin, second_admin', 'then the admin is told as an admin');

-- An admin decides ---------------------------------------------------------------------------------
delete from public.messages;
delete from public.absence_reports;
select is(pg_temp.report('mother', 'one', 'yusuf', 0, 2) || pg_temp.decide('admin', 'one', 'waiting', 'excused'), 'finefine', 'decided before the notice went out');
select is(pg_temp.told('one', 'absence_report'), null, 'the other admins have nothing left to answer');
select is(pg_temp.told('one', 'absence_decision'), 'mother', 'the parent who reported it is told, and the other one is not');
select is((select send_after - now() from public.messages where report_id = pg_temp.id('one')), interval '2 minutes', 'after two minutes');
update public.absence_reports set first_day = '2030-01-26', last_day = '2030-01-28' where id = pg_temp.id('one');
select is(pg_temp.decide('admin', 'one', 'excused', 'not_excused'), 'fine', 'changed in time');
select is((select title || '. ' || body from public.messages where report_id = pg_temp.id('one')),
  'Yusuf: absence not excused. Saturday 26 January to Monday 28 January. If you have a question, please contact the school.', 'only the new decision goes out, with its days');
select is(pg_temp.decide('admin', 'one', 'not_excused', 'excused'), 'fine', 'and changed back');
select is((select title || '. ' || body from public.messages where report_id = pg_temp.id('one')), 'Yusuf: absence excused. Saturday 26 January to Monday 28 January.', 'the words of an excused one');
select is(pg_temp.sender(2, 'absence_decision'), 1::bigint, 'it goes out');
select is(pg_temp.decide('admin', 'one', 'not_excused', 'excused') || pg_temp.decide('second_admin', 'one', 'waiting', 'excused'), 'finefine', 'the same decision again, after a lost answer or by another admin');
select is(pg_temp.decide('second_admin', 'one', 'waiting', 'not_excused'), 'CP004', 'and one that comes too late');
select is(pg_temp.sender(600, 'absence_decision'), 0::bigint, 'tell nobody anything new');

select is(pg_temp.decide('admin', 'one', 'excused', 'not_excused'), 'fine', 'another decision after the first was sent');
select is(pg_temp.decision('one'), 'absence not excused. 0 tries', 'is a new message');
select is(pg_temp.sender(2, 'absence_decision', false), 1::bigint, 'the sender takes it, and hears nothing from the push service');
select is(pg_temp.decide('admin', 'one', 'not_excused', 'excused'), 'fine', 'meanwhile it is changed back');
select is(pg_temp.decision('one'), 'absence excused. 0 tries', 'so the sender has nothing old left to try again');
select is(pg_temp.sender(1.9, 'absence_decision'), 0::bigint, 'the decision that stands waits two minutes, longer than one run of the sender');
select is(pg_temp.sender(0.1, 'absence_decision'), 1::bigint, 'and goes out last');

-- One day
select is(pg_temp.report('father', 'day', 'yusuf', 20, 20) || pg_temp.decide('admin', 'day', 'waiting', 'excused'), 'finefine', 'one day');
update public.absence_reports set first_day = '2030-02-04', last_day = '2030-02-04', status = 'not_excused' where id = pg_temp.id('day');
select is((select body from public.messages where report_id = pg_temp.id('day')), 'Monday 4 February. If you have a question, please contact the school.', 'is named once');
select is(pg_temp.told('day', 'absence_decision'), 'father', 'the father reported this one');

-- Taken back after it was excused, as long as it is still to come
select is(pg_temp.report('mother', 'trip', 'yusuf', 45, 46) || pg_temp.decide('admin', 'trip', 'waiting', 'excused') || pg_temp.take_back('mother', 'trip'), 'finefinefine', 'excused, and then taken back');
select is((select count(*) from public.messages where report_id = pg_temp.id('trip')), 0::bigint, 'nothing goes out about it any more');

-- What can be read on a locked phone, and by whom in the app -------------------------------------------
select is(pg_temp.report('mother', 'why', 'yusuf', 50, 50), 'fine', 'one more that waits');
select is((select count(*) from public.messages where messages::text ilike '%chickenpox%'), 0::bigint, 'no message holds the reason');
select pg_temp.sign_in('mother');
select is((select count(*) from public.messages), 0::bigint, 'a parent cannot read the queue');
select throws_ok($$ insert into public.messages (profile_id, student_id, report_id, kind, title, body) values (pg_temp.id('father'), pg_temp.id('yusuf'), pg_temp.id('why'), 'absence_decision', 'x', 'x') $$, '42501', null, 'or write to it');
select pg_temp.be_owner();

-- What a refusal says, to the person and in the database's own log. When a row breaks a rule of its table, the database
-- would repeat the row.
/** The code of the error, and "repeats it" when the word is anywhere in what the error says. */
create function pg_temp.refusal(who text, command text, word text) returns text language plpgsql as $$
declare
  code text; said text; detail text; hint text; context text;
begin
  perform pg_temp.sign_in(who);
  execute command;
  perform pg_temp.be_owner();
  return 'fine';
exception when others then
  get stacked diagnostics code = returned_sqlstate, said = message_text, detail = pg_exception_detail, hint = pg_exception_hint;
  perform pg_temp.be_owner();
  return code || case when concat(said, detail, hint) ilike '%' || word || '%' then ' repeats it' else '' end;
end $$;
select is(pg_temp.refusal('mother', format('select public.report_absence(%s, %L, %s, %s, %L)', id, pg_temp.id('yusuf'), first_day, last_day, reason), 'chickenpox'), code, 'a report with ' || what || ' is refused without the reason')
from (values
  ('a reason that is too long', 'gen_random_uuid()', 'current_date + 55', 'current_date + 55', rpad('Chickenpox', 201, '!'), '23514'),
  ('no reason',                 'gen_random_uuid()', 'current_date + 55', 'current_date + 55', null,                          '23514'),
  ('no id',                     'null',              'current_date + 55', 'current_date + 55', 'Chickenpox',                  '22023'),
  ('no first day',              'gen_random_uuid()', 'null',              'current_date + 55', 'Chickenpox',                  '22023'),
  ('no last day',               'gen_random_uuid()', 'current_date + 55', 'null',              'Chickenpox',                  '22023'),
  ('days in the wrong order',   'gen_random_uuid()', 'current_date + 55', 'current_date + 54', 'Chickenpox',                  '22023')
) as broken (what, id, first_day, last_day, reason, code);
select is(pg_temp.refusal('mother', format('select public.report_absence(%L, %L, current_date + 50, current_date + 50, %L)', pg_temp.id('why'), pg_temp.id('yusuf'), rpad('Chickenpox', 201, '!')), 'chickenpox'), '23514', 'the same for a correction');
select is(pg_temp.refusal('admin', format('select public.decide_absence(%L, %L, null)', pg_temp.id('why'), 'waiting'), 'chickenpox'), '22023', 'and for a decision that is none');
select is(pg_temp.decide('admin', 'why', null, 'excused'), 'CP004', 'a decision has to say what the admin saw');

-- Everything else that people write freely goes in with their own rights, and then the database leaves the row out.
select is(pg_temp.refusal('teacher_a', format($$insert into public.recitations (student_id, day, kind, juz, quarters, result, note) values (%L, current_date - 1, 'dhor', 1, %L, 'good', %L)$$, pg_temp.id('yusuf'), quarters, note), 'mumbles'), '23514', 'a lesson with ' || what || ' is refused without its note')
from (values ('a note that is too long', '{1}', rpad('Mumbles', 501, '!')), ('no quarters', null, 'Mumbles')) as broken (what, quarters, note);
select is(pg_temp.refusal('teacher_a', format($$select public.save_recitation(%L, current_date - 1, 'dhor', 1::smallint, '{"juz": 1, "quarters": [1]}', null, 'good', %L)$$, pg_temp.id('yusuf'), rpad('Mumbles', 501, '!')), 'mumbles'), '23514', 'the same through the function of the app');
select is(pg_temp.refusal('admin', format($$insert into public.announcements (id, text) values (gen_random_uuid(), %L)$$, rpad('Secret plan', 1001, '!')), 'secret'), '23514', 'and so is an announcement without its text');

-- A login that is removed
delete from auth.users where id = pg_temp.id('mother');
select is(pg_temp.decide('admin', 'why', 'waiting', 'excused'), 'fine', 'a report of someone whose login is gone can be decided');
select is((select count(*) from public.messages where report_id = pg_temp.id('why')), 0::bigint, 'and there is nobody to tell');

select * from finish();
rollback;
