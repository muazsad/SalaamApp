-- Migration 0022, and section 23 of docs/SPEC.md: who may be texted, what ends that, and what becomes of a text.
-- Each thing that can stop a text is tried by itself, with everything else in order.
begin;
\ir helpers.psql
select plan(169);

-- Nothing of the made-up school is in the way.
delete from public.messages;
delete from public.texts;
delete from public.text_agreements;
delete from public.text_stops;
update private.texting set is_on = true, day_record = true, contact = 'office@school.example';
insert into public.text_wordings (version, words) values ('Test 1', 'Yes, text me.');
update public.profiles set phone = '+14135550151' where id = pg_temp.id('mother');
update public.profiles set phone = '+14135550152' where id = pg_temp.id('father');
update public.profiles set phone = '+442079460123' where id = pg_temp.id('other_parent');

create function pg_temp.at(clock time, days integer default 0) returns timestamptz language sql as $$
  select (private.school_today() + days + clock) at time zone 'America/New_York';
$$;
create function pg_temp.agree(who text, n integer, on_day date default private.school_today() - 3) returns uuid language plpgsql as $$
declare id uuid := ('cccccccc-0000-4000-8000-0000000000' || to_char(n, 'FM00'))::uuid;
begin
  perform pg_temp.sign_in('admin');
  perform public.record_text_agreement(id, pg_temp.id(who), (select phone from public.profiles p where p.id = pg_temp.id(who)), on_day, 'enrollment_form', 'Test 1');
  perform pg_temp.be_owner();
  return id;
end $$;
-- As if everything that waits had been due for a while. What was put aside stays there.
create function pg_temp.due() returns void language sql as $$
  update public.texts set send_after = '2020-01-01' where sent_at is null and send_after <> 'infinity';
$$;
-- What the sender would send now, by name.
create function pg_temp.claims(clock time default '12:00', days integer default 0) returns text[] language plpgsql as $$
declare found text[];
begin
  perform pg_temp.due();
  perform pg_temp.be_server();
  select array_agg(kind || ' to ' || phone order by kind, phone) into found from public.claim_due_texts(10, pg_temp.at(clock, days));
  perform pg_temp.be_owner();
  return coalesce(found, '{}');
end $$;
-- The same, without anything being claimed.
create function pg_temp.would_claim(clock time default '12:00', days integer default 0) returns text[] language plpgsql as $$
declare found text[];
begin
  begin
    found := pg_temp.claims(clock, days);
    raise exception 'undo' using errcode = 'XX999';
  exception when sqlstate 'XX999' then null;
  end;
  return found;
end $$;
-- What a change does to what would go out, without keeping the change.
create function pg_temp.after(change text, clock time default '12:00', days integer default 0) returns text[] language plpgsql as $$
declare found text[];
begin
  begin
    execute change;
    found := pg_temp.claims(clock, days);
    raise exception 'undo' using errcode = 'XX999';
  exception when sqlstate 'XX999' then null;
  end;
  return found;
end $$;
create function pg_temp.mark(how public.attendance_status) returns void language plpgsql as $$
begin
  perform pg_temp.sign_in('teacher_a');
  insert into public.attendance (student_id, day, status) values (pg_temp.id('yusuf'), private.school_today(), how)
  on conflict (student_id, day) do update set status = excluded.status;
  perform pg_temp.be_owner();
end $$;
-- What send-messages does with someone who has no phone: it picks the message up, finds none, and hands it over.
create function pg_temp.push_fails(why text default 'no_phone') returns integer language plpgsql as $$
declare n integer; ids bigint[];
begin
  update public.messages set send_after = '2020-01-01' where sent_at is null and send_after <> 'infinity';
  perform pg_temp.be_server();
  select array_agg(id) into ids from public.claim_due_messages(100);
  update public.messages set last_error = why where id = any (ids);
  n := public.hand_over_to_texts(ids);
  perform pg_temp.be_owner();
  return n;
end $$;
create function pg_temp.sends(clock time default '12:00') returns text[] language plpgsql as $$
declare found text[];
begin
  perform pg_temp.due();
  perform pg_temp.be_server();
  with got as (select * from public.claim_due_texts(10, pg_temp.at(clock)))
  select array_agg(kind || ' to ' || phone order by kind, phone), array_agg(public.text_accepted(id, 'SM' || id || '-' || attempts)::text) into found from got;
  perform pg_temp.be_owner();
  return coalesce(found, '{}');
end $$;

-- Recording an agreement --------------------------------------------------------------------------------
select pg_temp.sign_in('admin');
select throws_ok(command, code, null, what) from (values
  ($$ select public.record_text_agreement(gen_random_uuid(), pg_temp.id('mother'), '+14135550151', private.school_today() + 1, 'enrollment_form', 'Test 1') $$, '22023', 'nobody agrees in the future'),
  ($$ select public.record_text_agreement(gen_random_uuid(), pg_temp.id('mother'), '+14135550151', null, 'enrollment_form', 'Test 1') $$, '22023', 'an agreement has a day'),
  ($$ select public.record_text_agreement(gen_random_uuid(), pg_temp.id('mother'), '+14135550151', private.school_today(), 'by phone', 'Test 1') $$, '22023', 'it was signed on a form'),
  ($$ select public.record_text_agreement(gen_random_uuid(), pg_temp.id('mother'), '+14135550151', private.school_today(), 'enrollment_form', 'Test 2') $$, '22023', 'its words are words that the school has adopted'),
  ($$ select public.record_text_agreement(gen_random_uuid(), pg_temp.id('mother'), '+14135550199', private.school_today(), 'enrollment_form', 'Test 1') $$, 'CP005', 'it is for the number that the admin saw'),
  ($$ select public.record_text_agreement(gen_random_uuid(), pg_temp.id('teacher_b'), null, private.school_today(), 'enrollment_form', 'Test 1') $$, '22023', 'someone without a number cannot agree'),
  ($$ select public.record_text_agreement(gen_random_uuid(), pg_temp.id('other_parent'), '+442079460123', private.school_today(), 'enrollment_form', 'Test 1') $$, '22023', 'a number from another country is not texted'),
  ($$ select public.record_text_agreement(gen_random_uuid(), gen_random_uuid(), '+14135550151', private.school_today(), 'enrollment_form', 'Test 1') $$, 'P0002', 'nobody is not there')
) as refused (command, code, what);
select throws_ok($$ select public.record_text_agreement(gen_random_uuid(), pg_temp.id('mother'), '+14135550199', private.school_today(), 'enrollment_form', 'Test 1') $$,
  'CP005', 'Someone else has changed this meanwhile.', 'a refusal does not repeat the number');
select pg_temp.be_owner();
select is((select count(*) from public.text_agreements), 0::bigint, 'none of that left anything behind');
select is(pg_temp.after($$ update public.profiles set phone = null where id = pg_temp.id('mother') $$), '{}', 'without an agreement nothing is texted');

select pg_temp.agree('mother', 1);
select pg_temp.agree('mother', 1);
select results_eq($$ select profile_id, phone, agreed_on, how, wording, recorded_by, confirmed_at from public.text_agreements $$,
  $$ values (pg_temp.id('mother'), '+14135550151', private.school_today() - 3, 'enrollment_form', 'Test 1', pg_temp.id('admin'), null::timestamptz) $$,
  'who agreed, for which number, when, how, to which words, and who wrote it down. Saving twice adds one.');
select is((select count(*) from public.texts), 1::bigint, 'and one text to confirm it');
select ok((select send_after > now() + interval '1 minute' from public.texts), 'which waits two minutes, so that an admin can undo a slip');
select throws_ok($$ select pg_temp.agree('mother', 2) $$, 'CP005', null, 'there is one at a time');
select pg_temp.be_owner();
-- The admin pressed Save, got no answer, corrected the day and pressed it again.
select pg_temp.agree('mother', 1, private.school_today() - 2);
select is((select agreed_on from public.text_agreements), private.school_today() - 2, 'a correction counts, also when the first try had arrived');
insert into public.text_stops (phone, started_at) values ('+14135550151', now());
select throws_ok($$ select pg_temp.agree('mother', 1, private.school_today() - 3) $$, 'CP006', null, 'but not to a day before they replied STOP');
select pg_temp.be_owner();
delete from public.text_stops;
select pg_temp.agree('mother', 1);
update public.text_agreements set confirmed_at = now();
select lives_ok($$ select pg_temp.agree('mother', 1) $$, 'sending the same again changes nothing');
select throws_ok($$ select pg_temp.agree('mother', 1, private.school_today() - 2) $$, 'CP005', null, 'once the parent has heard of it, a record is not rewritten');
select pg_temp.be_owner();
update public.text_agreements set confirmed_at = null, recorded_by = null;
select throws_ok($$ select pg_temp.agree('mother', 1, private.school_today() - 2) $$, 'CP005', null, 'nor by another admin');
select pg_temp.be_owner();
update public.text_agreements set recorded_by = pg_temp.id('admin');
select pg_temp.sign_in('admin');
select throws_ok($$ select public.record_text_agreement('cccccccc-0000-4000-8000-000000000001', pg_temp.id('father'), '+14135550152', private.school_today(), 'enrollment_form', 'Test 1') $$,
  '42501', null, 'nor turned into the agreement of someone else');
select pg_temp.be_owner();
update public.text_agreements set ended_at = now(), ended_by = 'stop';
select lives_ok($$ select pg_temp.agree('mother', 1, private.school_today() - 2) $$, 'a Save that is sent again after it ended is no error');
select results_eq('select agreed_on, ended_by from public.text_agreements', $$ values (private.school_today() - 3, 'stop') $$, 'and brings nothing back');
select pg_temp.be_owner();
update public.text_agreements set ended_at = null, ended_by = null;
update public.texts set send_after = now() + interval '2 minutes', last_error = null;

-- Who may do this: 01, 28 and access.live.ts have the lists.
create function pg_temp.answer(who text, command text) returns text language plpgsql as $$
begin
  perform pg_temp.sign_in(who);
  execute command;
  return 'done';
exception when others then
  return sqlstate;
end $$;
select is(pg_temp.answer(who, command), '42501', who || what)
from unnest('{mother,teacher_a,former_admin}'::text[]) as who, (values
  ($$ select public.record_text_agreement(gen_random_uuid(), pg_temp.id('father'), '+14135550152', private.school_today(), 'enrollment_form', 'Test 1') $$, ' cannot record one'),
  ($$ select public.end_text_agreement('cccccccc-0000-4000-8000-000000000001') $$, ' cannot end one'),
  ($$ select public.confirm_again('cccccccc-0000-4000-8000-000000000001') $$, ' cannot have it confirmed again'),
  ($$ select * from public.text_status(pg_temp.id('mother')) $$, ' cannot see one')
) as tried (command, what);
select pg_temp.sign_in('mother');
select is((select count(*) from public.text_wordings), 0::bigint, 'and sees no wordings');
select pg_temp.be_owner();

-- The text to confirm ---------------------------------------------------------------------------------------
select is(pg_temp.would_claim(), array['confirmation to +14135550151'], 'with everything in order it goes out');
select is(pg_temp.would_claim(clock), case when goes then array['confirmation to +14135550151'] else '{}' end, clock || what) from (values
  ('07:59:59'::time, false, ' is too early'), ('08:00', true, ' is not'), ('19:59:59', true, ' is not too late'), ('20:00', false, ' is'), ('00:00', false, ' is night')
) as hours (clock, goes, what);
select is(pg_temp.after(change), '{}', what) from (values
  ($$ update private.texting set is_on = false $$, 'not while texting is switched off'),
  ($$ create schema test_site $$, 'not on the test site, whatever the switch says'),
  ($$ update public.text_agreements set ended_at = now(), ended_by = 'school' $$, 'not when the agreement has ended'),
  ($$ update public.text_agreements set ended_at = now(), ended_by = 'school'; update public.texts set send_after = '2020-01-01' $$, 'also if its text was not put aside'),
  ($$ update public.profiles set phone = '+14135550153' where id = pg_temp.id('mother') $$, 'not when the number has changed'),
  ($$ update public.text_agreements set phone = '+14135550153' $$, 'not when the agreement is for another number'),
  ($$ update public.profiles set phone = null where id = pg_temp.id('mother') $$, 'not when it was taken away'),
  ($$ select * from public.text_reply('+14135550151', 'stop') $$, 'not after a STOP'),
  ($$ insert into public.text_stops (phone) values ('+14135550151') $$, 'not when the number is on the list, even if an agreement still stands'),
  ($$ delete from public.guardians where profile_id = pg_temp.id('mother') $$, 'not to someone who is no parent here any more'),
  ($$ delete from auth.users where id = pg_temp.id('mother') $$, 'not when the account is gone')
) as stops (change, what);
select is((select count(*) from public.texts where last_error is not null), 0::bigint, 'none of that was kept');
select throws_ok($$ update private.texting set contact = null $$, '23514', null, 'it cannot be on without an answer for HELP');

select is(pg_temp.claims(), array['confirmation to +14135550151'], 'the sender takes it');
select is((select attempts from public.texts), 1::smallint, 'which counts as a try');
select is((select count(*) from public.claim_due_texts(10, pg_temp.at('12:05'))), 0::bigint, 'and nobody else gets it for ten minutes');
select is((select count(*) from public.claim_due_texts(10, pg_temp.at('12:10'))), 1::bigint, 'after that it comes back');
update public.texts set attempts = 5;
select is(pg_temp.would_claim(), '{}', 'five times in all');
update public.texts set attempts = 1;

-- Nothing else before it, and what is handed over -------------------------------------------------------------
select pg_temp.mark('absent');
select is((select count(*) from public.messages where kind = 'absence'), 2::bigint, 'both parents are to be told');
select is(pg_temp.push_fails(), 1, 'only the one who agreed gets a text instead');
select results_eq($$ select p.id, m.send_after = 'infinity' from public.messages m join public.profiles p on p.id = m.profile_id where m.kind = 'absence' order by 2 $$,
  $$ values (pg_temp.id('father'), false), (pg_temp.id('mother'), true) $$, 'and the app does not try hers again, so she cannot be told twice');
select is(pg_temp.would_claim(), array['confirmation to +14135550151'], 'an absence waits for the text that confirms');
select is(pg_temp.sends(), array['confirmation to +14135550151'], 'once that is out');
select ok((select confirmed_at is not null from public.text_agreements), 'which is written down');
select is(pg_temp.would_claim(), array['absence to +14135550151'], 'the absence goes');

-- Whether it is still true, right before it goes ----------------------------------------------------------------
select is(pg_temp.after(change), '{}', what) from (values
  ($$ select pg_temp.mark('present') $$, 'not when the absence was corrected meanwhile'),
  ($$ select pg_temp.mark('excused') $$, 'not when it was excused'),
  ($$ delete from public.guardians where profile_id = pg_temp.id('mother') and student_id = pg_temp.id('yusuf') $$, 'not to a parent who was unlinked from this child'),
  ($$ insert into public.guardians values (pg_temp.id('mother'), pg_temp.id('maryam')); delete from public.guardians where profile_id = pg_temp.id('mother') and student_id = pg_temp.id('yusuf') $$, 'also when another child of theirs is here'),
  ($$ select * from public.text_reply('+14135550151', 'stop') $$, 'a STOP stops a text that is waiting'),
  ($$ select pg_temp.sign_in('admin'); select public.end_text_agreement('cccccccc-0000-4000-8000-000000000001'); select pg_temp.be_owner() $$, 'so does an admin who ends the agreement'),
  ($$ update public.messages set sent_at = now(), last_error = null where kind = 'absence' $$, 'not when the app got through after all'),
  ($$ delete from public.messages where kind = 'absence' $$, 'not when the message is gone'),
  ($$ update public.text_agreements set confirmed_at = null $$, 'never before the text that confirms')
) as stops (change, what);
select is(pg_temp.after($$ update public.students set left_on = private.school_today() where id = pg_temp.id('yusuf') $$), array['absence to +14135550151'],
  'a child who left today and is still marked absent was absent today');
select is(pg_temp.would_claim('12:00', 1), '{}', 'an absence is not news any more the day after');
select is(pg_temp.would_claim('21:00'), '{}', 'and never goes out at night');

-- What staff see, and what the phone company says later ---------------------------------------------------------
select is(pg_temp.sends(), array['absence to +14135550151'], 'it goes out');
select results_eq($$ select sent_at is not null, last_error from public.messages where kind = 'absence' and profile_id = pg_temp.id('mother') $$,
  $$ values (true, null::text) $$, 'and staff see that she was told');
select is(pg_temp.push_fails(), 0, 'nothing is handed over twice');
select is(pg_temp.would_claim(), '{}', 'and nothing goes twice');
create function pg_temp.absence() returns public.texts language sql as $$ select * from public.texts where kind = 'absence' order by id desc limit 1 $$;
select public.text_outcome((pg_temp.absence()).id, 'SM-of-someone-else', false, 'twilio_30003');
select is((pg_temp.absence()).last_error, null, 'a report about another text changes nothing');
select public.text_outcome((pg_temp.absence()).id, (pg_temp.absence()).sid, false, 'twilio_30003');
select is((select last_error from public.messages where kind = 'absence' and profile_id = pg_temp.id('mother')), 'not_delivered', 'when it did not arrive, staff see "not reached"');
select is(pg_temp.would_claim(), '{}', 'and it is not sent again');
update public.messages set last_error = null where kind = 'absence' and profile_id = pg_temp.id('mother');

-- The last thing a parent hears is the truth ----------------------------------------------------------------------
select pg_temp.mark('late');
select is(pg_temp.push_fails(), 1, 'a correction is handed over too');
select is(pg_temp.would_claim(), array['absence_correction to +14135550151'], 'and goes to someone who was told of the absence');
select is(pg_temp.after($$ select pg_temp.mark('excused') $$), '{}', 'but not when it turns out that he is excused');
select is(pg_temp.after($$ select pg_temp.mark('absent') $$), '{}', 'nor when the student is marked absent again');
select is(pg_temp.sends(), array['absence_correction to +14135550151'], 'she hears that he is at school');
select pg_temp.mark('absent');
select is(pg_temp.push_fails(), 1, 'marked absent once more, the alert is new');
select is(pg_temp.sends(), array['absence to +14135550151'], 'and goes out as a new text');
select pg_temp.mark('present');
select is(pg_temp.push_fails(), 1, 'and so does the correction after it');
select is(pg_temp.sends(), array['absence_correction to +14135550151'], 'the last text is the true one');

-- Someone who was never told of the absence is not told that it was a mistake.
select pg_temp.agree('father', 3);
select pg_temp.sends();
delete from public.messages;
delete from public.texts where kind <> 'confirmation';
delete from public.attendance where student_id = pg_temp.id('yusuf') and day = private.school_today();
select pg_temp.mark('absent');
select is(pg_temp.push_fails(), 2, 'now both parents have agreed');
select pg_temp.mark('present');
select pg_temp.push_fails();
select is(pg_temp.would_claim(), '{}', 'when the absence was corrected before its text went out, neither hears anything');
update public.messages set sent_at = now(), last_error = null where kind = 'absence' and profile_id = pg_temp.id('father');
select is(pg_temp.would_claim(), array['absence_correction to +14135550152'], 'the one who heard of it in the app hears of the correction');

-- Reasons to hand over --------------------------------------------------------------------------------------------
delete from public.messages;
create function pg_temp.message(rest text, kind public.message_kind default 'absence') returns integer language plpgsql as $$
declare new_id bigint; n integer;
begin
  delete from public.messages; delete from public.texts where texts.kind <> 'confirmation';
  insert into public.messages (profile_id, student_id, day, kind, title, body, attempts)
  values (pg_temp.id('mother'), pg_temp.id('yusuf'), private.school_today(), message.kind, 'Test', 'Test', 1) returning id into new_id;
  execute 'update public.messages set ' || rest;
  perform pg_temp.be_server();
  n := public.hand_over_to_texts(array[new_id]);
  perform pg_temp.be_owner();
  return n;
end $$;
select is(pg_temp.message(rest), n, what) from (values
  ($$ last_error = 'no_phone' $$, 1, 'no phone with the app'),
  ($$ last_error = 'not_delivered', sent_at = now() $$, 1, 'Expo says that no phone got it'),
  ($$ last_error = 'http_503', attempts = 5 $$, 1, 'Expo could not be reached five times'),
  ($$ last_error = 'http_503', attempts = 4 $$, 0, 'the app tries once more first'),
  ($$ sent_at = now() $$, 0, 'the app got through'),
  ($$ last_error = 'no_phone', attempts = 0 $$, 0, 'the alert was made new meanwhile')
) as given (rest, n, what);
select is(pg_temp.message($$ last_error = 'no_phone' $$, 'absence_correction'), 1, 'a correction');
select is(pg_temp.message($$ last_error = 'no_phone' $$, 'daily_record'), 1, 'the day''s record, when the school has chosen it');
select is(pg_temp.would_claim(), array['daily_record to +14135550151'], 'goes out');
select is(pg_temp.would_claim('09:00', 1), array['daily_record to +14135550151'], 'also the next morning');
select is(pg_temp.would_claim('09:00', 2), '{}', 'but no later');
select is(pg_temp.after($$ update private.texting set day_record = false $$), '{}', 'and not when the school has changed its mind');
update private.texting set day_record = false;
select is(pg_temp.message($$ last_error = 'no_phone' $$, 'daily_record'), 0, 'otherwise it stays in the app');
select is((select send_after = 'infinity' from public.messages), false, 'which goes on trying');
update private.texting set is_on = false;
select is(pg_temp.message($$ last_error = 'no_phone' $$), 0, 'while texting is off nothing is handed over');
select is((select send_after = 'infinity' from public.messages), false, 'and the app goes on as if there were no texts');
update private.texting set is_on = true;
update public.text_agreements set ended_at = now(), ended_by = 'school' where profile_id = pg_temp.id('mother');
select is(pg_temp.message($$ last_error = 'no_phone' $$), 0, 'nor when the agreement has ended');
update public.text_agreements set ended_at = null, ended_by = null where profile_id = pg_temp.id('mother');
insert into public.text_stops (phone) values ('+14135550151');
select is(pg_temp.message($$ last_error = 'no_phone' $$), 0, 'nor to a number that replied STOP');
delete from public.text_stops;

-- Nothing else becomes a text.
insert into public.messages (profile_id, student_id, day, kind, title, body, attempts, last_error)
values (pg_temp.id('mother'), pg_temp.id('yusuf'), private.school_today(), 'absence_review', 'Test', 'Test', 1, 'no_phone');
insert into public.announcements (id, text) values (pg_temp.id('news'), 'Test');
update public.messages set attempts = 1, last_error = 'no_phone' where kind = 'announcement';
select is((select public.hand_over_to_texts(array_agg(id)) from public.messages where kind in ('absence_review', 'announcement')), 0, 'notices for admins and announcements are not texted');

-- STOP, START and HELP ----------------------------------------------------------------------------------------------
select results_eq($$ select * from public.text_reply('+14135550151', 'help') $$, $$ select school_name, 'office@school.example' from public.school_settings $$, 'HELP gets the contact');
select ok((select ended_at is null from public.text_agreements where profile_id = pg_temp.id('mother')), 'and changes nothing');
select public.text_reply('+14135550151', 'start');
select is((select count(*) from public.text_stops), 0::bigint, 'START from someone who never stopped changes nothing');

update private.texting set is_on = false;
select public.text_reply('+14135550151', 'stop');
select results_eq($$ select ended_by, ended_at is not null from public.text_agreements where profile_id = pg_temp.id('mother') $$, $$ values ('stop', true) $$,
  'STOP ends the agreement, also while texting is off');
update private.texting set is_on = true;
select results_eq($$ select ended_by from public.text_agreements where profile_id = pg_temp.id('father') $$, $$ values (null::text) $$, 'of that number only');
select lives_ok($$ select public.text_reply('+14135550151', 'stop') $$, 'a second STOP does no harm');
select public.text_reply('not a number', 'stop');
select public.text_reply('+14135550188', 'stop');
select is((select array_agg(phone order by phone) from public.text_stops), array['+14135550151', '+14135550188'], 'a number that nobody here has is remembered too, and nonsense is not');

select throws_ok($$ select pg_temp.agree('mother', 4) $$, 'CP006', null, 'a form from before the STOP does not count');
select pg_temp.be_owner();
select pg_temp.agree('mother', 5, private.school_today());
select is(pg_temp.would_claim(), '{}', 'with a new one and no START, nothing goes');
select public.text_reply('+14135550151', 'start');
select is(pg_temp.would_claim(), array['confirmation to +14135550151'], 'with both it begins again, with a text to confirm');
select public.text_reply('+14135550151', 'stop');
select public.text_reply('+14135550151', 'start');
select is(pg_temp.would_claim(), '{}', 'START alone brings nothing back');
select ok((select bool_and(send_after = 'infinity' and last_error = 'agreement_ended') from public.texts t join public.text_agreements a on a.id = t.agreement_id
  where a.profile_id = pg_temp.id('mother') and t.sent_at is null), 'what was waiting is put aside');
select public.text_reply('+14135550151', 'stop');
select pg_temp.agree('mother', 10, private.school_today());
select is(pg_temp.would_claim(), '{}', 'a STOP after a START counts like the first one');

-- The list is about the number, and outlives the account.
select public.text_reply('+14135550152', 'stop');
delete from auth.users where id = pg_temp.id('father');
select is((select count(*) from public.text_agreements where phone = '+14135550152'), 0::bigint, 'the agreement goes with the account');
update public.profiles set phone = '+14135550152' where id = pg_temp.id('other_parent');
select pg_temp.agree('other_parent', 6, private.school_today());
select is(pg_temp.would_claim(), '{}', 'whoever gets that number later is not texted either, until they reply START');

-- What Twilio says -----------------------------------------------------------------------------------------------------
delete from public.text_stops;
delete from public.texts;
delete from public.text_agreements;
select pg_temp.agree('mother', 7);
create function pg_temp.text() returns public.texts language sql as $$ select * from public.texts $$;
select pg_temp.claims();
select public.text_refused((pg_temp.text()).id, 'http_503', false);
select is(pg_temp.would_claim(), array['confirmation to +14135550151'], 'after a fault it is tried again');
select public.text_refused((pg_temp.text()).id, 'twilio_21614', true);
select is(pg_temp.would_claim(), '{}', 'but not when the number cannot get texts');
select pg_temp.sign_in('admin');
select is((select confirmation from public.text_status(pg_temp.id('mother'))), 'not_sent', 'which an admin sees');
select pg_temp.be_owner();
-- Five tries that all fail, with the clock that the sender has.
update public.texts set attempts = 0, send_after = pg_temp.at('08:00'), last_error = null;
create function pg_temp.tries() returns text[] language plpgsql as $$
declare found text[] := '{}'; moment timestamptz := pg_temp.at('08:00');
begin
  while moment <= pg_temp.at('19:50') loop
    if exists (select from public.claim_due_texts(10, moment)) then
      found := found || to_char(moment at time zone 'America/New_York', 'HH24:MI');
      perform public.text_refused((pg_temp.text()).id, 'no_answer', false);
    end if;
    moment := moment + interval '10 minutes';
  end loop;
  return found;
end $$;
select is(pg_temp.tries(), '{08:00,08:10,08:40,10:40,16:40}'::text[], 'a text to confirm is tried five times over most of a school day');
create function pg_temp.seen(send_after timestamptz, attempts integer) returns text language plpgsql as $$
declare found text;
begin
  update public.texts set send_after = seen.send_after, attempts = seen.attempts;
  perform pg_temp.sign_in('admin');
  select confirmation into found from public.text_status(pg_temp.id('mother'));
  perform pg_temp.be_owner();
  return found;
end $$;
select is(pg_temp.seen(now() - interval '1 minute', 4), 'waiting', 'while it is still tried, an admin sees that it is on its way');
select is(pg_temp.seen(now() + interval '1 minute', 5), 'waiting', 'also during the last try');
select is(pg_temp.seen(now() - interval '1 minute', 5), 'not_sent', 'and after it, that it did not go out');
select pg_temp.sign_in('admin');
select public.confirm_again('cccccccc-0000-4000-8000-000000000007');
select is((select confirmation from public.text_status(pg_temp.id('mother'))), 'waiting', 'an admin can have it tried again');
select pg_temp.be_owner();
select is((pg_temp.text()).attempts, 1::smallint, 'which counts as a second try, so the sender looks for the first one before');
select is(pg_temp.would_claim(), array['confirmation to +14135550151'], 'and it goes');
create function pg_temp.again(change text) returns smallint language plpgsql as $$
declare n smallint;
begin
  execute 'update public.texts set attempts = 3, send_after = now() - interval ''1 minute''';
  execute change;
  perform pg_temp.sign_in('admin');
  perform public.confirm_again('cccccccc-0000-4000-8000-000000000007');
  perform pg_temp.be_owner();
  return (pg_temp.text()).attempts;
end $$;
select is(pg_temp.again('select 1'), 3::smallint, 'pressing it while it is still tried changes nothing');
select is(pg_temp.again($$ update public.texts set attempts = 5; update public.text_agreements set confirmed_at = now() $$), 5::smallint, 'nor once the parent has it');
select is(pg_temp.again($$ update public.texts set attempts = 5; update public.text_agreements set confirmed_at = null, ended_at = now(), ended_by = 'school' $$), 5::smallint, 'nor when the agreement has ended');
update public.text_agreements set ended_at = null, ended_by = null;
select public.text_refused((pg_temp.text()).id, 'opted_out', true);
select is((select ended_by from public.text_agreements), 'stop', 'an opt-out that only Twilio knew of is a STOP');
select is((select count(*) from public.text_stops where phone = '+14135550151' and started_at is null), 1::bigint, 'and is on the list');

delete from public.text_stops;
delete from public.text_agreements;
select pg_temp.agree('mother', 8);
select pg_temp.claims();
select public.text_outcome((pg_temp.text()).id, 'SM-lost', true);
select results_eq($$ select sid, sent_at is not null from public.texts $$, $$ values ('SM-lost', true) $$, 'a report settles a text whose answer got lost');
select ok((select confirmed_at is not null from public.text_agreements), 'and it counts as confirmed');
select public.text_accepted((pg_temp.text()).id, 'SM-other');
select is((pg_temp.text()).sid, 'SM-lost', 'the sender cannot undo that');
savepoint before_opt_out;
select public.text_outcome((pg_temp.text()).id, 'SM-lost', false, 'opted_out');
select is((select ended_by from public.text_agreements), 'stop', 'an opt-out that comes with a report is a STOP as well');
rollback to before_opt_out;

-- What an admin sees --------------------------------------------------------------------------------------------------------
select pg_temp.sign_in('admin');
select results_eq($$ select is_on, agreed_on, how, wording, confirmation, ended_by, stopped_at from public.text_status(pg_temp.id('mother')) $$,
  $$ values (true, private.school_today() - 3, 'enrollment_form', 'Test 1', 'sent', null::text, null::timestamptz) $$, 'an agreement that holds');
select public.end_text_agreement('cccccccc-0000-4000-8000-000000000008');
select public.end_text_agreement('cccccccc-0000-4000-8000-000000000008');
select is((select ended_by from public.text_status(pg_temp.id('mother'))), 'school', 'one that an admin ended');
select results_eq($$ select is_on, agreement_id, confirmation from public.text_status(pg_temp.id('admin')) $$, $$ values (true, null::uuid, null::text) $$, 'and none');
select is((select count(*) from public.text_wordings where version = 'Test 1'), 1::bigint, 'and the words on the form');
select throws_ok(format('select * from public.%I', one), '42501', null, 'not even an admin reads ' || one) from unnest('{text_agreements,text_stops,texts}'::text[]) as one;
select throws_ok($$ select * from private.texting $$, '42501', null, 'or the switch');
select throws_ok($$ update private.texting set is_on = true $$, '42501', null, 'or turns it');
select pg_temp.be_server();
select throws_ok($$ update private.texting set is_on = true $$, '42501', null, 'and the server''s own key does not either');
select pg_temp.be_owner();

-- What is kept ---------------------------------------------------------------------------------------------------------------
delete from public.texts;
delete from public.text_agreements;
delete from public.messages;
update public.school_settings set keep_messages_days = 30;
select pg_temp.agree('mother', 9);
create function pg_temp.old(what text) returns bigint language plpgsql as $$
begin
  alter table public.texts disable trigger note_change;
  execute 'update public.texts set changed_at = now() - interval ''31 days'', ' || what;
  alter table public.texts enable trigger note_change;
  perform private.forget_old_messages();
  return (select count(*) from public.texts);
end $$;
select is(pg_temp.old('attempts = 0'), 1::bigint, 'a text to confirm that still waits is never too old');
select is(pg_temp.old('attempts = 5'), 1::bigint, 'nor one that gave up, because it can be tried again');
select is(pg_temp.old('sent_at = now()'), 0::bigint, 'one that went out goes after 30 days');
insert into public.texts (agreement_id, kind, student_id, day) select id, 'absence', pg_temp.id('yusuf'), private.school_today() - 1 from public.text_agreements;
select is(pg_temp.old('attempts = 0'), 1::bigint, 'what may still be texted stays');
select is(pg_temp.old('day = private.school_today() - 31'), 0::bigint, 'and an old one goes, sent or not');
select is((select count(*) from public.text_agreements), 1::bigint, 'the agreement stays');

-- The schedule ----------------------------------------------------------------------------------------------------------------
delete from vault.secrets where name in ('project_url', 'cron_key');
select vault.create_secret('https://made-up.example.com', 'project_url');
select vault.create_secret('made-up-key', 'cron_key');
create function pg_temp.tick() returns bigint language plpgsql as $$
begin
  delete from net.http_request_queue;
  execute (select command from cron.job where jobname = 'send-texts');
  return (select count(*) from net.http_request_queue where url = 'https://made-up.example.com/functions/v1/send-texts' and headers ->> 'apikey' = 'made-up-key');
end $$;
select is(pg_temp.tick(), 1::bigint, 'the schedule calls the sender');
update private.texting set is_on = false;
select is(pg_temp.tick(), 0::bigint, 'and not while texting is off');

select * from finish();
rollback;
