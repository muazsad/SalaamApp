-- Section 10: the message queue as the sender uses it, and phones.
begin;
\ir helpers.psql
select plan(18);

create function pg_temp.add_message(who text, which public.message_kind, due timestamptz) returns void
language sql as $$
  insert into public.messages (profile_id, student_id, day, kind, title, body, send_after)
  values (pg_temp.id(who), pg_temp.id('yusuf'), private.school_today(), which, 'Test', 'Test', due);
$$;
select pg_temp.add_message('mother', 'daily_record', now() - interval '1 minute');
select pg_temp.add_message('father', 'daily_record', now() + interval '1 minute');

-- Picking up messages -----------------------------------------------------------
select pg_temp.be_server();
select set_eq($$ select profile_id from public.claim_due_messages(100000) where student_id = pg_temp.id('yusuf') $$,
  $$ values (pg_temp.id('mother')) $$, 'the sender gets messages that are due, and only those');
select is_empty($$ select id from public.claim_due_messages(100000) where student_id = pg_temp.id('yusuf') $$,
  'a message that was picked up is not handed out again straight away');
select results_eq($$
  select attempts::integer, send_after from public.messages where profile_id = pg_temp.id('mother')
$$, $$ values (1, now() + interval '10 minutes') $$, 'a message that was not sent comes back ten minutes later');

update public.messages set send_after = now(), attempts = 4 where profile_id = pg_temp.id('mother');
select is((select count(*) from public.claim_due_messages(100000) where profile_id = pg_temp.id('mother')), 1::bigint,
  'a message is tried a fifth time');
update public.messages set send_after = now() where profile_id = pg_temp.id('mother');
select is((select count(*) from public.claim_due_messages(100000) where profile_id = pg_temp.id('mother')), 0::bigint,
  'a message is not tried a sixth time');
update public.messages set send_after = now(), attempts = 1, sent_at = now() where profile_id = pg_temp.id('mother');
select is((select count(*) from public.claim_due_messages(100000) where profile_id = pg_temp.id('mother')), 0::bigint,
  'a message that was sent is never handed out again');
select throws_ok($$ select pg_temp.add_message('mother', 'daily_record', now()) $$, '23505', null,
  'the same message cannot be queued twice for one parent, child and day');

-- "A phone moves to whoever signed in on it last." ---------------------------------
select pg_temp.sign_in('mother');
select public.register_push_token('test-phone');
select public.register_push_token('test-tablet');
select is((select count(*) from public.push_tokens), 2::bigint, 'one person can have two phones');
select lives_ok($$ select public.register_push_token('test-phone') $$, 'registering the same phone again is fine');
select is((select count(*) from public.push_tokens), 2::bigint, 'registering the same phone again adds nothing');

select pg_temp.sign_in('father');
select is((select count(*) from public.push_tokens), 0::bigint, 'nobody sees another person''s phones');
select is(pg_temp.rows_changed($$ delete from public.push_tokens $$), 0, 'nobody can remove another person''s phone');
select throws_ok($$ insert into public.push_tokens values ('test-other', pg_temp.id('mother')) $$, '42501', null,
  'nobody can register a phone for another person');
select public.register_push_token('test-phone');
select is((select array_agg(token) from public.push_tokens), array['test-phone'],
  'the phone now belongs to whoever signed in last');
select pg_temp.sign_in('mother');
select is((select array_agg(token) from public.push_tokens), array['test-tablet'],
  'the phone no longer belongs to the person before');
select is(pg_temp.rows_changed($$ delete from public.push_tokens where token = 'test-tablet' $$), 1,
  'a person can remove their own phone when they sign out');
select pg_temp.be_owner();
select is((select profile_id from public.push_tokens where token = 'test-phone'), pg_temp.id('father'),
  'a phone has one owner');
select is((select count(*) from public.push_tokens where token = 'test-tablet'), 0::bigint,
  'the removed phone is gone');

select * from finish();
rollback;
