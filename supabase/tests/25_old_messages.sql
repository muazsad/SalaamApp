-- Migration 0020: what is kept of messages, and for how long. And a phone's address, which is in one place only.
begin;
\ir helpers.psql
select plan(47);

-- The made-up school has messages of its own, and its settings are its own too.
delete from public.messages;
delete from public.push_tickets;
update public.school_settings set keep_messages_days = 30;

-- One message to the mother about Yusuf for each way in which it can have ended. `n` says which.
create temporary table made (n integer primary key, id bigint);
create function pg_temp.queue(n integer, days_ago integer, rest jsonb default '{}') returns void language plpgsql as $$
declare new_id bigint;
begin
  insert into public.messages (profile_id, student_id, day, kind, title, body, sent_at, attempts, send_after, last_error)
  values (pg_temp.id('mother'), pg_temp.id('yusuf'), private.school_today() - 400 + n, 'daily_record', 'Test', 'Test',
          (rest ->> 'sent_at')::timestamptz, coalesce((rest ->> 'attempts')::integer, 0),
          coalesce(rest ->> 'send_after', now()::text)::timestamptz, rest ->> 'last_error')
  returning id into new_id;
  insert into made values (n, new_id);
  -- As if nothing had happened to it since. The trigger would write today.
  alter table public.messages disable trigger note_change;
  update public.messages set changed_at = now() - make_interval(days => days_ago) where id = new_id;
  alter table public.messages enable trigger note_change;
end $$;
create function pg_temp.still_there() returns integer[] language sql as $$
  select coalesce(array_agg(n order by n), '{}') from made join public.messages using (id);
$$;
create function pg_temp.start_again() returns void language sql as $$
  delete from public.messages; delete from made;
$$;

-- What goes, and what stays ------------------------------------------------------------------------------
select pg_temp.queue(1, 31, '{"sent_at": "2020-01-01", "attempts": 1}');
select pg_temp.queue(2, 29, '{"sent_at": "2020-01-01", "attempts": 1}');
select pg_temp.queue(3, 31, '{"sent_at": "2020-01-01", "attempts": 1, "last_error": "not_delivered"}');
select pg_temp.queue(4, 31, '{"attempts": 5, "last_error": "no_phone"}');
select pg_temp.queue(5, 29, '{"attempts": 5, "last_error": "no_phone"}');
select pg_temp.queue(6, 31, '{"attempts": 1, "send_after": "infinity", "last_error": "too_late"}');
select pg_temp.queue(7, 400);                                                   -- never tried
select pg_temp.queue(8, 400, '{"send_after": "2100-01-01"}');                   -- not due yet
select pg_temp.queue(9, 400, '{"attempts": 4, "last_error": "http_503"}');      -- one try left
select is(private.forget_old_messages(), 4, 'it says how many it took away');
select is(pg_temp.still_there(), array[2, 5, 7, 8, 9],
  'what was sent, given up or put aside goes after 30 days, and what can still be sent never does');
select is(private.forget_old_messages(), 0, 'a second run finds nothing more');

-- To the minute, with a clock of our own.
select is(private.forget_old_messages(now() + interval '23 hours 59 minutes'), 0, 'a minute before the 30 days are over it is still there');
select is(private.forget_old_messages(now() + interval '24 hours 1 minute'), 2, 'and a minute after, it goes');
select is(pg_temp.still_there(), array[7, 8, 9], 'even then nothing goes that can still be sent');

-- Each change counts.
select pg_temp.start_again();
select pg_temp.queue(1, 31, '{"sent_at": "2020-01-01", "attempts": 1}');
update public.messages set last_error = 'not_delivered';
select is(private.forget_old_messages(), 0, 'the 30 days start again when something happens to it');
update public.messages set changed_at = '2000-01-01';
select is((select changed_at from public.messages), now(), 'nobody can make a message look old');
select is((select count(*) from public.messages where changed_at is null), 0::bigint, 'every message has a time');

-- How long is a setting.
select pg_temp.start_again();
select pg_temp.queue(n, n * 10 + 1, '{"sent_at": "2020-01-01", "attempts": 1}') from generate_series(1, 9) n;
update public.school_settings set keep_messages_days = 60;
select private.forget_old_messages();
select is(pg_temp.still_there(), array[1, 2, 3, 4, 5], 'the school can keep them for 60 days');
update public.school_settings set keep_messages_days = 7;
select private.forget_old_messages();
select is(pg_temp.still_there(), '{}'::integer[], 'or for a week');
select throws_ok(format('update public.school_settings set keep_messages_days = %s', days), '23514', null, days || ' days are refused')
from unnest(array[6, 366, -1]) as days;
select throws_ok('update public.school_settings set keep_messages_days = null', '23502', null, 'and so is no number');

-- Nobody is told twice --------------------------------------------------------------------------------------
-- Even with the shortest time, and everything as old as can be.
select pg_temp.start_again();
insert into public.messages (profile_id, student_id, day, kind, title, body, sent_at, attempts, changed_at)
select pg_temp.id('mother'), pg_temp.id('yusuf'), private.school_today() + d, 'daily_record', 'Test', 'Test', now(), 1, now() - interval '100 days'
from generate_series(-1, 1) d;
select private.forget_old_messages();
select results_eq('select day from public.messages order by day', 'select private.school_today() + d from generate_series(0, 1) d',
  'a message about today stays, because it keeps the same one from being sent again');

select pg_temp.start_again();
select pg_temp.sign_in('admin');
insert into public.announcements (id, text, class_ids) values (pg_temp.id('news'), 'Made up', null);
select pg_temp.be_owner();
update public.messages set sent_at = now(), attempts = 1 where announcement_id = pg_temp.id('news');
insert into public.announcement_reads (announcement_id, profile_id) values (pg_temp.id('news'), pg_temp.id('mother'));
create function pg_temp.about_news() returns bigint language sql as $$ select count(*) from public.messages where announcement_id = pg_temp.id('news') $$;
create temporary table told as select pg_temp.about_news() as how_many;
select cmp_ok((select how_many from told), '>=', 4::bigint, 'the parents were told of an announcement');
select private.forget_old_messages(now() + interval '13 days');
select is(pg_temp.about_news(), (select how_many from told), 'for as long as it is new in the app, the messages stay');
select pg_temp.sign_in('admin');
update public.announcements set class_ids = array[pg_temp.id('class_b')] where id = pg_temp.id('news');
update public.announcements set class_ids = null where id = pg_temp.id('news');
select pg_temp.be_owner();
select is((select count(*) from public.messages where announcement_id = pg_temp.id('news') and sent_at is null), 0::bigint,
  'so changing it back and forth tells nobody again');
select private.forget_old_messages(now() + interval '15 days');
select is(pg_temp.about_news(), 0::bigint, 'after two weeks they go');
select is((select count(*) from public.announcement_reads where announcement_id = pg_temp.id('news')), 1::bigint, 'who has read it stays');
select is((select count(*) from public.announcements where id = pg_temp.id('news')), 1::bigint, 'and so does the announcement');
update public.announcements set posted_on = private.school_today() - 15 where id = pg_temp.id('news');
select pg_temp.sign_in('admin');
update public.announcements set class_ids = array[pg_temp.id('class_b')] where id = pg_temp.id('news');
update public.announcements set class_ids = null where id = pg_temp.id('news');
select pg_temp.be_owner();
select is(pg_temp.about_news(), 0::bigint, 'an announcement that is not new any more tells nobody, also without its messages');
update public.school_settings set keep_messages_days = 30;

-- A decision about a report whose message has gone. A new decision is news again, and there is one message for it.
insert into public.absence_reports (id, student_id, first_day, last_day, reason, reported_by)
values (pg_temp.id('report'), pg_temp.id('yusuf'), private.school_today(), private.school_today(), 'Made up', pg_temp.id('mother'));
select pg_temp.sign_in('admin');
select public.decide_absence(pg_temp.id('report'), 'waiting', 'not_excused');
select pg_temp.be_owner();
update public.messages set sent_at = now(), attempts = 1 where report_id = pg_temp.id('report');
select private.forget_old_messages(now() + interval '31 days');
select is((select count(*) from public.messages where report_id = pg_temp.id('report')), 0::bigint, 'a message about a decision goes too');
select is((select status::text from public.absence_reports where id = pg_temp.id('report')), 'not_excused', 'the report and its decision stay');
select pg_temp.sign_in('admin');
select public.decide_absence(pg_temp.id('report'), 'not_excused', 'excused');
select pg_temp.be_owner();
select is((select array_agg(title) from public.messages where report_id = pg_temp.id('report')), array['Yusuf: absence excused'],
  'and a changed decision is still told, once');

-- The records of the school ------------------------------------------------------------------------------------
create temporary table before as select
  (select count(*) from public.recitations) as lessons, (select count(*) from public.attendance) as attendance,
  (select count(*) from public.grades) as grades, (select count(*) from public.absence_reports) as reports;
select private.forget_old_messages(now() + interval '10 years', 1000000);
select results_eq($$ select (select count(*) from public.recitations), (select count(*) from public.attendance),
  (select count(*) from public.grades), (select count(*) from public.absence_reports) $$, 'select * from before',
  'lessons, attendance, grades and reports are not touched, even ten years later');

-- Tickets --------------------------------------------------------------------------------------------------------
select pg_temp.start_again();
select pg_temp.queue(1, 0, '{"sent_at": "2027-01-01", "attempts": 1}');
insert into public.push_tickets (id, phone_id, profile_id, message_id, created_at)
select 'ticket ' || hours, gen_random_uuid(), pg_temp.id('mother'), (select id from made), now() - make_interval(hours => hours)
from unnest(array[1, 47, 49, 500]) hours;
select is(private.forget_old_messages(), 2, 'tickets that the sender left behind go after two days');
select is((select array_agg(id order by id) from public.push_tickets), array['ticket 1', 'ticket 47'],
  'the sender has a whole day longer than Expo to settle the others');
select is(pg_temp.still_there(), array[1], 'a ticket takes no message with it');

-- A little at a time ------------------------------------------------------------------------------------------------
select pg_temp.start_again();
delete from public.push_tickets;
insert into public.messages (profile_id, student_id, day, kind, title, body, sent_at, attempts, changed_at)
select pg_temp.id('mother'), pg_temp.id('yusuf'), private.school_today() - 1500 + n, 'daily_record', 'Test', 'Test', now(), 1, now() - make_interval(days => 1500 - n)
from generate_series(1, 1500) n;
select is(private.forget_old_messages(), 1000, 'one run takes at most a thousand');
select is((select min(day) from public.messages), private.school_today() - 499, 'and the oldest first');
select is(private.forget_old_messages(), 469, 'the next one takes the rest');
select is((select count(*) from public.messages), 31::bigint, 'and then only today and the last 30 days are left');

-- The schedule ---------------------------------------------------------------------------------------------------------
select results_eq($$ select schedule, command, active from cron.job where jobname = 'forget-old-messages' $$,
  $$ values ('23 * * * *', 'select private.forget_old_messages()', true) $$, 'the database does it by itself, every hour');
update private.clean_up set finished_at = now() - interval '25 hours';
select is(public.clean_up_is_late(), true, 'when it has not finished for a day, the sender hears of it');
select lives_ok((select command from cron.job where jobname = 'forget-old-messages'), 'what the schedule runs works');
select is(public.clean_up_is_late(), false, 'after a run everything is fine again');
delete from private.clean_up;
select is(public.clean_up_is_late(), true, 'and no answer counts as late');
insert into private.clean_up default values;
delete from public.messages;
delete from public.school_settings;
select is(private.forget_old_messages(), 0, 'before the school is set up it does nothing, and does not fail');
insert into public.school_settings (school_name, time_zone) values ('Test school', 'America/New_York');

-- Who may do what ---------------------------------------------------------------------------------------------------------
select is((select count(*) from unnest(array['anon', 'authenticated', 'service_role']) as role
  where has_function_privilege(role, 'private.forget_old_messages(timestamptz, integer)', 'execute')
     or has_table_privilege(role, 'private.clean_up', 'select, insert, update, delete')), 0::bigint,
  'only the database itself can clear messages');
select is((select array_agg(role order by role) from unnest(array['anon', 'authenticated', 'service_role']) as role
  where has_function_privilege(role, 'public.clean_up_is_late()', 'execute')), array['service_role'], 'and only the sender asks whether it is late');

select pg_temp.sign_in('mother');
select public.register_push_token('made-up-address');
select is((select count(*) from public.push_tokens), 1::bigint, 'a parent can see that there is a phone');
select throws_ok('select token from public.push_tokens', '42501', null, 'but not its address');
select throws_ok('delete from public.push_tokens', '42501', null, 'and takes it off the list only with the function');
select pg_temp.sign_in('admin');
select is((select array_agg(profile_id) from public.push_tokens where profile_id = pg_temp.id('mother')), array[pg_temp.id('mother')],
  'an admin sees who has a phone');
select throws_ok('select id, token from public.push_tokens', '42501', null, 'and no address either');

select * from finish();
rollback;
