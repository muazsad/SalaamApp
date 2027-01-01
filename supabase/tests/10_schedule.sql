-- Migration 0004: the schedule of the sender, and what is kept about messages on their way.
begin;
\ir helpers.psql
select plan(16);

-- The schedule ----------------------------------------------------------------------
select results_eq($$ select jobname::text, schedule, active from cron.job order by 1 $$,
  $$ values ('forget-old-messages', '23 * * * *', true), ('forget-old-runs', '0 8 * * *', true),
  ('forget-old-sign-ins', '37 * * * *', true), ('send-messages', '* * * * *', true),
  ('send-texts', '* * * * *', true) $$,
  'the two senders run every minute, and the two clean-ups every hour');

-- Runs what the schedule runs. What it asks for only leaves when this file ends, and it is rolled back.
create function pg_temp.tick() returns void language plpgsql as $$
begin
  delete from net.http_request_queue;
  execute (select command from cron.job where jobname = 'send-messages');
end $$;
delete from vault.secrets where name in ('project_url', 'cron_key');
select pg_temp.tick();
select is((select count(*) from net.http_request_queue), 0::bigint, 'without an address and a key it does nothing, and does not fail');
select vault.create_secret('https://made-up.example.com', 'project_url');
select pg_temp.tick();
select is((select count(*) from net.http_request_queue), 0::bigint, 'with only an address it still does nothing');
select vault.create_secret('made-up-key', 'cron_key');
select pg_temp.tick();
select results_eq($$ select url, headers ->> 'apikey', timeout_milliseconds from net.http_request_queue $$,
  $$ values ('https://made-up.example.com/functions/v1/send-messages', 'made-up-key', 55000) $$,
  'with both it calls the function once, with the key');

select ok(not has_table_privilege(role, 'vault.decrypted_secrets', 'select'), role || ' cannot read the key')
from unnest(array['anon', 'authenticated']) as role;
select ok(not has_schema_privilege(role, 'cron', 'usage'), role || ' cannot see or change the schedule')
from unnest(array['anon', 'authenticated']) as role;

-- Tickets ----------------------------------------------------------------------------
select pg_temp.sign_in('teacher_a');
insert into public.attendance (student_id, day, status) values (pg_temp.id('yusuf'), private.school_today(), 'absent')
  on conflict (student_id, day) do update set status = 'absent';
select throws_ok($$ select * from public.push_tickets $$, '42501', null, 'a teacher cannot read tickets');
select throws_ok($$ insert into public.push_tickets (id, phone_id, profile_id) values ('x', gen_random_uuid(), pg_temp.id('teacher_a')) $$,
  '42501', null, 'a teacher cannot write one');

select pg_temp.be_server();
insert into public.push_tickets (id, phone_id, profile_id, message_id)
select 'ticket of ' || p.name, gen_random_uuid(), m.profile_id, m.id
from (values ('mother'), ('father')) as p(name)
join public.messages m on m.profile_id = pg_temp.id(p.name) and m.student_id = pg_temp.id('yusuf') and m.kind = 'absence';
select is((select count(*) from public.push_tickets where id like 'ticket of %'), 2::bigint, 'the server can write tickets');
select throws_ok($$ insert into public.push_tickets (id, phone_id) values ('nobody', gen_random_uuid()) $$, '23502', null,
  'a ticket always says whose phone it is');

select pg_temp.be_owner();
delete from public.messages where profile_id = pg_temp.id('mother');
select results_eq($$ select id, message_id is null from public.push_tickets where id like 'ticket of %' order by 1 $$,
  $$ values ('ticket of father', false), ('ticket of mother', true) $$,
  'a ticket outlives its message, so that a phone without the app is still found');
delete from auth.users where id = pg_temp.id('mother');
select is((select array_agg(id) from public.push_tickets where id like 'ticket of %'), array['ticket of father'],
  'nothing is left of a person''s phone once their account is deleted');

-- What staff see about an alert ---------------------------------------------------------
select pg_temp.sign_in('teacher_a');
select is((select count(*) from public.messages where student_id = pg_temp.id('yusuf') and kind = 'absence'), 1::bigint,
  'a teacher can see how the alert of their own student went');
select pg_temp.sign_in('teacher_b');
select is((select count(*) from public.messages where student_id = pg_temp.id('yusuf')), 0::bigint,
  'a teacher of another class cannot');

select * from finish();
rollback;
