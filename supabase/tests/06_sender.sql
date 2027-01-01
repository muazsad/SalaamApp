-- Section 10: the message queue as the sender uses it, and phones.
begin;
\ir helpers.psql
select plan(20);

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

-- The addresses on one person's list. Nobody can read them in the app, so the owner of the database does.
select pg_temp.be_owner();
create function pg_temp.phones_of(who text) returns text[] language sql security definer as $$
  select coalesce(array_agg(token order by token), '{}') from public.push_tokens where profile_id = pg_temp.id(who);
$$;

select pg_temp.sign_in('father');
select is((select count(*) from public.push_tokens), 0::bigint, 'nobody sees another person''s phones');
select lives_ok($$ select public.remove_push_token('test-phone') $$, 'taking another person''s phone off the list gives no error');
select is(pg_temp.phones_of('mother'), array['test-phone', 'test-tablet'], 'and does nothing');
select throws_ok($$ insert into public.push_tokens values ('test-other', pg_temp.id('mother')) $$, '42501', null,
  'nobody can register a phone for another person');
select public.register_push_token('test-phone');
select is(pg_temp.phones_of('father'), array['test-phone'], 'the phone now belongs to whoever signed in last');
select pg_temp.sign_in('mother');
select is(pg_temp.phones_of('mother'), array['test-tablet'], 'the phone no longer belongs to the person before');
select public.remove_push_token('test-phone');
select is(pg_temp.phones_of('father'), array['test-phone'], 'who can no longer take it off the list, for example with a request that comes late');
select public.remove_push_token('test-tablet');
select is(pg_temp.phones_of('mother'), '{}'::text[], 'a person can remove their own phone when they sign out');
select lives_ok($$ select public.remove_push_token('test-tablet'), public.remove_push_token(null) $$, 'a second time, or without a phone, it does nothing');
select is(pg_temp.phones_of('father'), array['test-phone'], 'and the other phone is still there');

select * from finish();
rollback;
